-- Ensure service_role has full CRUD grants on tutoring_student_signups
-- so server actions using the service-role client can insert sign-ups.
grant select, insert, update, delete on public.tutoring_student_signups to service_role;
