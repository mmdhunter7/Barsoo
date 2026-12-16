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