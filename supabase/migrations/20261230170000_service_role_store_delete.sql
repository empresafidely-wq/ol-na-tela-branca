-- The platform admin server function deletes only the explicitly selected stores.
-- Keep the permission server-only; browser roles do not receive DELETE access.
grant delete on table public.stores to service_role;
