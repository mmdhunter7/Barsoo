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