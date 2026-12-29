-- customer_card_snapshot updates last_access_at, so PostgreSQL must treat it
-- as VOLATILE. Without this, customer_register fails when it returns the card.
alter function public.customer_card_snapshot(bytea) volatile;
