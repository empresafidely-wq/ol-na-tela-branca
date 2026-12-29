export function customerServiceKey(env: NodeJS.ProcessEnv = process.env) {
  return env["CARIMBOU_SUPABASE_SECRET_KEY"] ?? env["SUPABASE_SERVICE_ROLE_KEY"] ?? env["KEYSUP"];
}

export function customerServerConfigured(env: NodeJS.ProcessEnv = process.env) {
  return Boolean(env["SUPABASE_URL"] && env["SUPABASE_PUBLISHABLE_KEY"] && customerServiceKey(env));
}
