-- Least-privilege grants for the server-only service_role. RLS policies and
-- anon/authenticated privileges are intentionally unchanged.
GRANT SELECT ON public.platform_admins, public.customers TO service_role;
GRANT SELECT, UPDATE ON public.stores, public.subscriptions TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.platform_settings, public.platform_payments, public.store_members TO service_role;