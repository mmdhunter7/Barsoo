CREATE UNIQUE INDEX IF NOT EXISTS payroll_statements_driver_month_key
  ON public.payroll_statements (driver_id, month);

CREATE INDEX IF NOT EXISTS missions_driver_date_accounting_idx
  ON public.missions (driver_id, mission_date)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS standby_driver_date_accounting_idx
  ON public.standby_records (driver_id, duty_date)
  WHERE deleted_at IS NULL;