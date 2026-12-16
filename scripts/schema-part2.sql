-- part 2: functions
CREATE OR REPLACE FUNCTION public.admin_exists()
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin'); $$;
REVOKE ALL ON FUNCTION public.admin_exists() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_exists() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
AS $$
 SELECT EXISTS (
  SELECT 1 FROM public.user_roles ur
  JOIN public.profiles p ON p.id = ur.user_id
  WHERE ur.user_id = _user_id AND ur.role = _role
    AND p.is_active AND p.deleted_at IS NULL
    AND (
      auth.uid() = _user_id
      OR EXISTS (
        SELECT 1 FROM public.user_roles ar
        JOIN public.profiles ap ON ap.id = ar.user_id
        WHERE ar.user_id = auth.uid() AND ar.role = 'admin' AND ap.is_active AND ap.deleted_at IS NULL
      )
    )
 );
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_mission_driver(_mission_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
AS $$
 SELECT EXISTS (SELECT 1 FROM public.missions m WHERE m.id = _mission_id AND m.driver_id = _user_id AND m.deleted_at IS NULL);
$$;
GRANT EXECUTE ON FUNCTION public.is_mission_driver(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_mission_passenger(_mission_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
AS $$
 SELECT EXISTS (SELECT 1 FROM public.mission_stops s WHERE s.mission_id = _mission_id AND s.employee_id = _user_id);
$$;
GRANT EXECUTE ON FUNCTION public.is_mission_passenger(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.complete_initial_admin(_user_id uuid, _username text, _full_name text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public
AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('barsoo-initial-admin'));
 IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
  RAISE EXCEPTION 'مدیر سیستم قبلاً ایجاد شده است';
 END IF;
 IF _user_id IS NULL OR _username IS NULL OR _username !~ '^[a-z0-9._-]{3,32}$' OR _full_name IS NULL OR length(trim(_full_name)) < 2 OR length(_full_name) > 120 THEN
  RAISE EXCEPTION 'اطلاعات حساب معتبر نیست';
 END IF;
 INSERT INTO public.profiles(id, username, full_name, is_active) VALUES (_user_id, _username, _full_name, true);
 INSERT INTO public.user_roles(user_id, role) VALUES (_user_id, 'admin');
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.complete_initial_admin(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_initial_admin(uuid, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.request_record_deletion(_entity text, _id uuid)
RETURNS public.deletion_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE req public.deletion_requests; affected integer; active boolean;
BEGIN
 IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin'::public.app_role) IS NOT TRUE THEN
  RAISE EXCEPTION 'دسترسی مجاز نیست' USING ERRCODE = '42501';
 END IF;
 CASE _entity
 WHEN 'profiles' THEN
  IF _id = auth.uid() OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _id AND role = 'admin') THEN
   RAISE EXCEPTION 'حذف این حساب مجاز نیست';
  END IF;
  SELECT is_active INTO active FROM public.profiles WHERE id = _id FOR UPDATE;
  UPDATE public.profiles SET deleted_at = clock_timestamp(), is_active = false WHERE id = _id AND deleted_at IS NULL;
 WHEN 'missions' THEN
  UPDATE public.missions SET deleted_at = clock_timestamp() WHERE id = _id AND deleted_at IS NULL;
 WHEN 'standby_records' THEN
  UPDATE public.standby_records SET deleted_at = clock_timestamp() WHERE id = _id AND deleted_at IS NULL;
 WHEN 'driver_documents' THEN
  UPDATE public.driver_documents SET deleted_at = clock_timestamp() WHERE id = _id AND deleted_at IS NULL;
 WHEN 'flight_travelers' THEN
  UPDATE public.flight_travelers SET deleted_at = clock_timestamp() WHERE id = _id AND deleted_at IS NULL;
 WHEN 'travel_people' THEN
  UPDATE public.travel_people SET deleted_at = clock_timestamp() WHERE id = _id AND deleted_at IS NULL;
 WHEN 'vehicles' THEN
  UPDATE public.vehicles SET deleted_at = clock_timestamp() WHERE id = _id AND deleted_at IS NULL;
 WHEN 'rewards_penalties' THEN
  UPDATE public.rewards_penalties SET deleted_at = clock_timestamp() WHERE id = _id AND deleted_at IS NULL;
 WHEN 'messages' THEN
  UPDATE public.messages SET deleted_at = clock_timestamp() WHERE id = _id AND deleted_at IS NULL;
 WHEN 'sms_outbox' THEN
  UPDATE public.sms_outbox SET deleted_at = clock_timestamp() WHERE id = _id AND deleted_at IS NULL;
 WHEN 'ride_restrictions' THEN
  UPDATE public.ride_restrictions SET deleted_at = clock_timestamp() WHERE id = _id AND deleted_at IS NULL;
 WHEN 'payroll_statements' THEN
  UPDATE public.payroll_statements SET deleted_at = clock_timestamp() WHERE id = _id AND deleted_at IS NULL;
 ELSE
  RAISE EXCEPTION 'نوع سابقه معتبر نیست';
 END CASE;
 GET DIAGNOSTICS affected = ROW_COUNT;
 IF affected = 0 THEN RAISE EXCEPTION 'سابقه یافت نشد یا قبلاً حذف شده است'; END IF;
 INSERT INTO public.deletion_requests(entity, record_id, actor_id, previous_active)
 VALUES (_entity, _id, auth.uid(), active) RETURNING * INTO req;
 RETURN req;
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_record_deletion(_request uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE req public.deletion_requests; affected integer;
BEGIN
 IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin'::public.app_role) IS NOT TRUE THEN
  RAISE EXCEPTION 'دسترسی مجاز نیست' USING ERRCODE = '42501';
 END IF;
 SELECT * INTO req FROM public.deletion_requests WHERE id = _request FOR UPDATE;
 IF req.id IS NULL OR req.restored_at IS NOT NULL OR clock_timestamp() >= req.deadline THEN
  RAISE EXCEPTION 'فرصت بازگردانی تمام شده است';
 END IF;
 CASE req.entity
 WHEN 'profiles' THEN
  UPDATE public.profiles SET deleted_at = NULL, is_active = coalesce(req.previous_active, false) WHERE id = req.record_id AND deleted_at IS NOT NULL;
 WHEN 'missions' THEN
  UPDATE public.missions SET deleted_at = NULL WHERE id = req.record_id AND deleted_at IS NOT NULL;
 WHEN 'standby_records' THEN
  UPDATE public.standby_records SET deleted_at = NULL WHERE id = req.record_id AND deleted_at IS NOT NULL;
 WHEN 'driver_documents' THEN
  UPDATE public.driver_documents SET deleted_at = NULL WHERE id = req.record_id AND deleted_at IS NOT NULL;
 WHEN 'flight_travelers' THEN
  UPDATE public.flight_travelers SET deleted_at = NULL WHERE id = req.record_id AND deleted_at IS NOT NULL;
 WHEN 'travel_people' THEN
  UPDATE public.travel_people SET deleted_at = NULL WHERE id = req.record_id AND deleted_at IS NOT NULL;
 WHEN 'vehicles' THEN
  UPDATE public.vehicles SET deleted_at = NULL WHERE id = req.record_id AND deleted_at IS NOT NULL;
 WHEN 'rewards_penalties' THEN
  UPDATE public.rewards_penalties SET deleted_at = NULL WHERE id = req.record_id AND deleted_at IS NOT NULL;
 WHEN 'messages' THEN
  UPDATE public.messages SET deleted_at = NULL WHERE id = req.record_id AND deleted_at IS NOT NULL;
 WHEN 'sms_outbox' THEN
  UPDATE public.sms_outbox SET deleted_at = NULL WHERE id = req.record_id AND deleted_at IS NOT NULL;
 WHEN 'ride_restrictions' THEN
  UPDATE public.ride_restrictions SET deleted_at = NULL WHERE id = req.record_id AND deleted_at IS NOT NULL;
 WHEN 'payroll_statements' THEN
  UPDATE public.payroll_statements SET deleted_at = NULL WHERE id = req.record_id AND deleted_at IS NOT NULL;
 ELSE
  RAISE EXCEPTION 'نوع سابقه معتبر نیست';
 END CASE;
 GET DIAGNOSTICS affected = ROW_COUNT;
 IF affected = 0 THEN RAISE EXCEPTION 'سابقه یافت نشد یا قبلاً بازگردانده شده است'; END IF;
 UPDATE public.deletion_requests SET restored_at = clock_timestamp() WHERE id = req.id;
 RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.request_record_deletion(text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.restore_record_deletion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_record_deletion(text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.restore_record_deletion(uuid) TO authenticated, service_role;
