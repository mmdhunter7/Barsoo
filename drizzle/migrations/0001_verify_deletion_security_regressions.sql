-- Database regression tests. The fixture subtransaction always rolls back.
DO $tests$
DECLARE
 actor uuid;
 vehicle uuid := gen_random_uuid();
 req public.deletion_requests;
 restored boolean;
 seconds numeric;
 function_row record;
BEGIN
 FOR function_row IN
  SELECT oid, prosrc FROM pg_proc WHERE oid IN
   ('public.request_record_deletion(text,uuid)'::regprocedure,
    'public.restore_record_deletion(uuid)'::regprocedure)
 LOOP
  IF function_row.prosrc ~* '\mEXECUTE\M' THEN
   RAISE EXCEPTION 'Regression: dynamic deletion SQL';
  END IF;
  IF has_function_privilege('anon', function_row.oid, 'EXECUTE') THEN
   RAISE EXCEPTION 'Regression: anonymous execution';
  END IF;
  IF NOT has_function_privilege('authenticated', function_row.oid, 'EXECUTE') THEN
   RAISE EXCEPTION 'Regression: signed-in deletion unavailable';
  END IF;
 END LOOP;

 BEGIN
  SELECT id INTO actor FROM auth.users ORDER BY created_at LIMIT 1;
  IF actor IS NULL THEN RAISE EXCEPTION 'A provisioned account is required'; END IF;
  PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
  INSERT INTO public.profiles(id, username, full_name, is_active)
   VALUES(actor, 'security-test-' || gen_random_uuid(), 'آزمایش امنیت', true)
   ON CONFLICT(id) DO UPDATE SET is_active = true;
  DELETE FROM public.user_roles WHERE user_id = actor;
  INSERT INTO public.user_roles(user_id, role) VALUES(actor, 'admin');
  INSERT INTO public.vehicles(id, plate_number, model, capacity)
   VALUES(vehicle, 'security-test-' || vehicle, 'آزمایش', 4);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', actor, 'role', 'authenticated')::text, true);

  req := public.request_record_deletion('vehicles', vehicle);
  SELECT extract(epoch FROM deadline - created_at) INTO seconds
   FROM public.deletion_requests WHERE id = req.id;
  IF abs(seconds - 6) > 0.1 THEN RAISE EXCEPTION 'Regression: undo must allow six seconds'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.vehicles WHERE id = vehicle AND deleted_at IS NOT NULL) THEN
   RAISE EXCEPTION 'Regression: admin deletion did not persist';
  END IF;
  restored := public.restore_record_deletion(req.id);
  IF restored IS DISTINCT FROM true OR NOT EXISTS(SELECT 1 FROM public.vehicles WHERE id = vehicle AND deleted_at IS NULL) THEN
   RAISE EXCEPTION 'Regression: admin undo did not persist';
  END IF;
  BEGIN
   PERFORM public.restore_record_deletion(req.id);
   RAISE EXCEPTION 'Regression: repeated undo accepted' USING ERRCODE = 'ZX002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;

  req := public.request_record_deletion('vehicles', vehicle);
  UPDATE public.deletion_requests SET deadline = clock_timestamp() - interval '1 second' WHERE id = req.id;
  BEGIN
   PERFORM public.restore_record_deletion(req.id);
   RAISE EXCEPTION 'Regression: expired undo accepted' USING ERRCODE = 'ZX002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;

  BEGIN
   PERFORM public.request_record_deletion('vehicles; UPDATE public.profiles SET is_active=true', vehicle);
   RAISE EXCEPTION 'Regression: caller command accepted' USING ERRCODE = 'ZX002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
  UPDATE public.deletion_requests SET entity = 'company_settings', deadline = clock_timestamp() + interval '6 seconds' WHERE id = req.id;
  BEGIN
   PERFORM public.restore_record_deletion(req.id);
   RAISE EXCEPTION 'Regression: stored unsupported entity accepted' USING ERRCODE = 'ZX002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;

  UPDATE public.user_roles SET role = 'employee' WHERE user_id = actor;
  BEGIN
   PERFORM public.request_record_deletion('vehicles', vehicle);
   RAISE EXCEPTION 'Regression: non-admin deletion accepted' USING ERRCODE = 'ZX002';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
   PERFORM public.restore_record_deletion(req.id);
   RAISE EXCEPTION 'Regression: non-admin undo accepted' USING ERRCODE = 'ZX002';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  UPDATE public.user_roles SET role = 'admin' WHERE user_id = actor;
  PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
  UPDATE public.profiles SET is_active = false WHERE id = actor;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', actor, 'role', 'authenticated')::text, true);
  BEGIN
   PERFORM public.request_record_deletion('vehicles', vehicle);
   RAISE EXCEPTION 'Regression: inactive admin deletion accepted' USING ERRCODE = 'ZX002';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
   PERFORM public.restore_record_deletion(req.id);
   RAISE EXCEPTION 'Regression: inactive admin undo accepted' USING ERRCODE = 'ZX002';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  PERFORM set_config('request.jwt.claims', '{}', true);
  BEGIN
   PERFORM public.request_record_deletion('vehicles', vehicle);
   RAISE EXCEPTION 'Regression: missing identity deletion accepted' USING ERRCODE = 'ZX002';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
   PERFORM public.restore_record_deletion(req.id);
   RAISE EXCEPTION 'Regression: missing identity undo accepted' USING ERRCODE = 'ZX002';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  RAISE EXCEPTION 'Roll back all test fixtures' USING ERRCODE = 'ZX001';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN
  RAISE NOTICE 'Deletion security regression tests passed; all fixtures rolled back';
 END;
END;
$tests$;