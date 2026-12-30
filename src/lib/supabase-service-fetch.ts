/**
 * Supabase's modern keys (sb_secret_/sb_publishable_) are opaque, not JWTs:
 * they go only in `apikey`, never as a Bearer token. Legacy JWT keys and real
 * user tokens keep their Authorization header. Holds no secret itself.
 */
export function createServiceFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (
      (key.startsWith("sb_secret_") || key.startsWith("sb_publishable_")) &&
      headers.get("Authorization") === `Bearer ${key}`
    )
      headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}
