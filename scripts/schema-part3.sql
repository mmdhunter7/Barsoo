-- part 3: views + RLS
CREATE OR REPLACE VIEW public.driver_document_alerts WITH (security_invoker = true) AS
SELECT d.id, d.driver_id, p.full_name AS driver_name, d.document_type, d.document_number,
       d.expires_on, d.warning_days, d.notes, d.created_at
FROM public.driver_documents d
JOIN public.drivers dr ON dr.id = d.driver_id
JOIN public.profiles p ON p.id = dr.id
WHERE d.deleted_at IS NULL AND p.deleted_at IS NULL AND p.is_active
  AND (d.expires_on - CURRENT_DATE) <= d.warning_days;

CREATE OR REPLACE VIEW public.mission_driver_folders WITH (security_invoker = true) AS
SELECT m.driver_id, m.driver_name, count(*)::bigint AS total
FROM public.missions m
WHERE m.deleted_at IS NULL
GROUP BY m.driver_id, m.driver_name;

CREATE OR REPLACE VIEW public.standby_driver_folders WITH (security_invoker = true) AS
SELECT s.driver_id, s.driver_name, count(*)::bigint AS total
FROM public.standby_records s
WHERE s.deleted_at IS NULL
GROUP BY s.driver_id, s.driver_name;

ALTER TABLE public.accounting_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deletion_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flight_travelers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rewards_penalties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ride_restrictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.standby_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_documents ENABLE ROW LEVEL SECURITY;

-- Read access for signed-in users (mutations go through service-role server functions
-- or SECURITY DEFINER RPCs). Admins additionally see soft-deleted rows.
CREATE POLICY read_profiles ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY read_user_roles ON public.user_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY read_vehicles ON public.vehicles FOR SELECT TO authenticated USING (true);
CREATE POLICY read_drivers ON public.drivers FOR SELECT TO authenticated USING (true);
CREATE POLICY read_employees ON public.employees FOR SELECT TO authenticated USING (true);
CREATE POLICY read_travel_people ON public.travel_people FOR SELECT TO authenticated USING (true);
CREATE POLICY read_flight_travelers ON public.flight_travelers FOR SELECT TO authenticated USING (true);
CREATE POLICY read_missions ON public.missions FOR SELECT TO authenticated USING (true);
CREATE POLICY read_mission_stops ON public.mission_stops FOR SELECT TO authenticated USING (true);
CREATE POLICY read_payroll ON public.payroll_statements FOR SELECT TO authenticated USING (true);
CREATE POLICY read_rewards ON public.rewards_penalties FOR SELECT TO authenticated USING (true);
CREATE POLICY read_ride_restrictions ON public.ride_restrictions FOR SELECT TO authenticated USING (true);
CREATE POLICY read_messages ON public.messages FOR SELECT TO authenticated USING (true);
CREATE POLICY read_sms ON public.sms_outbox FOR SELECT TO authenticated USING (true);
CREATE POLICY read_standby ON public.standby_records FOR SELECT TO authenticated USING (true);
CREATE POLICY read_driver_documents ON public.driver_documents FOR SELECT TO authenticated USING (true);
CREATE POLICY read_accounting_rates ON public.accounting_rates FOR SELECT TO authenticated USING (true);
CREATE POLICY read_company_settings ON public.company_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY read_deletion_requests ON public.deletion_requests FOR SELECT TO authenticated USING (true);

-- Authenticated users may send messages and upload nothing else directly.
CREATE POLICY insert_messages ON public.messages FOR INSERT TO authenticated WITH CHECK (sender_id = auth.uid());
CREATE POLICY update_own_message ON public.messages FOR UPDATE TO authenticated USING (sender_id = auth.uid()) WITH CHECK (sender_id = auth.uid());
