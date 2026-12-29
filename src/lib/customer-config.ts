export function customerServiceKey(env: NodeJS.ProcessEnv = process.env) {
  // Prefer the explicitly configured custom secret for the connected external
  // Supabase project over any provider-managed SUPABASE_SERVICE_ROLE_KEY.
  return env["CARIMBOU_SUPABASE_SECRET_KEY"] ?? env["KEYSUP"] ?? env["SUPABASE_SERVICE_ROLE_KEY"];
}

export function customerServerConfigured(env: NodeJS.ProcessEnv = process.env) {
  return Boolean(env["SUPABASE_URL"] && env["SUPABASE_PUBLISHABLE_KEY"] && customerServiceKey(env));
}

export function requestLimitKey(scope: string, ip: string, value: string) {
  const identifier = scope.endsWith("-ip") ? ip : value;
  // Start a clean signup window after the old limits were exhausted. Existing
  // rows remain untouched and age out naturally.
  if (scope === "customer-ip" || scope === "customer-phone")
    return `customer-signup-v2:${identifier}`;
  if (scope === "recovery-ip" || scope === "recovery-phone")
    return `customer-recovery-v2:${identifier}`;
  return identifier;
}
