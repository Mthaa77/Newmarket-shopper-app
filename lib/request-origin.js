export function requestOrigin(req) {
  const host = req.headers?.host;
  if (typeof host === 'string' && /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host)) {
    return (!req.socket?.encrypted && /^(?:localhost|127\.0\.0\.1)(?::|$)/i.test(host) ? 'http://' : 'https://') + host;
  }
  const deploymentHost = process.env.VERCEL_ENV === 'production'
    ? process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
    : process.env.VERCEL_URL;
  return 'https://' + (deploymentHost || 'localhost');
}
