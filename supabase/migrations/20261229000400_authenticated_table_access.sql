-- Give the authenticated app role the table privileges required by its RLS policies.
-- Row-level security continues to scope reads and writes to each member's store.

grant select on public.stores,
  public.store_drafts,
  public.store_members,
  public.programs,
  public.customers,
  public.cards,
  public.card_cycles,
  public.stamp_events,
  public.stamp_requests,
  public.redemptions,
  public.recovery_requests,
  public.consents,
  public.message_logs,
  public.subscriptions,
  public.audit_logs
to authenticated;

-- These are the only direct table mutations used by the owner-facing screens.
grant update on public.stores to authenticated;
grant delete on public.store_members to authenticated;
