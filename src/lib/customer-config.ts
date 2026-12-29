export function customerServiceKey(env: NodeJS.ProcessEnv = process.env) {
  return env["CARIMBOU_SUPABASE_SECRET_KEY"] ?? env["SUPABASE_SERVICE_ROLE_KEY"] ?? env["KEYSUP"];
}

export function customerServerConfigured(env: NodeJS.ProcessEnv = process.env) {
  return Boolean(env["SUPABASE_URL"] && env["SUPABASE_PUBLISHABLE_KEY"] && customerServiceKey(env));
}

export function requestLimitKey(scope: string, ip: string, value: string) {
  const identifier = scope.endsWith("-ip") ? ip : value;
  // Start a clean signup window after the old limits were exhausted. Existing
  // rows remain untouched and age out naturally.
  return scope === "customer-ip" || scope === "customer-phone"
    ? `customer-signup-v2:${identifier}`
    : identifier;
}
