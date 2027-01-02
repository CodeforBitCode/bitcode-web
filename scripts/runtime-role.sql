-- One-time provisioning only. No password here. Set it through the operator's
-- secure credential manager and deploy only this login to the runtime.
CREATE ROLE bitcode_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO bitcode_runtime;
GRANT SELECT (id,email,status,display_name,email_verified_at) ON public.users TO bitcode_runtime;
GRANT SELECT ON public.user_roles, public.user_credentials, public.staff_mailboxes TO bitcode_runtime;
GRANT UPDATE (password_hash,failed_login_attempts,locked_until,password_changed_at,updated_at) ON public.user_credentials TO bitcode_runtime;
GRANT SELECT, INSERT, DELETE ON public.auth_sessions, public.password_resets, public.password_alerts TO bitcode_runtime;
GRANT UPDATE (expires_at) ON public.password_resets TO bitcode_runtime;
GRANT UPDATE (attempts,due_at) ON public.password_alerts TO bitcode_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.request_limits TO bitcode_runtime;
GRANT SELECT, INSERT, UPDATE ON public.enquiries, public.student_profiles, public.course_registrations TO bitcode_runtime;
GRANT SELECT, INSERT ON public.fee_receipts, public.business_history TO bitcode_runtime;
