import "server-only";

function parseUrl(value: string | undefined) {
  if (!value?.trim()) return null;
  const text = value.trim();
  try {
    return new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
}

/**
 * The address used for links in emails. Never taken from the request, because a
 * forged Host header could then send a password link to someone else's site.
 *
 * On Vercel, a missing or localhost NEXTAUTH_URL (easily copied over from
 * .env.local) falls back to the project's own production address.
 */
export function getSiteUrl() {
  const configured = parseUrl(process.env.NEXTAUTH_URL);
  const isLocal = configured !== null && ["localhost", "127.0.0.1", "[::1]"].includes(configured.hostname);
  if (process.env.VERCEL && (!configured || isLocal)) {
    return parseUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL)?.origin ?? null;
  }
  return configured?.origin ?? null;
}
