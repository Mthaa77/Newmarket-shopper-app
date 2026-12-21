// Browser writes must originate from this exact host. A bearer-only command line
// request may omit Origin, but must not carry cookies or browser fetch metadata.
export function allowedWrite(req) {
  const headers = req.headers || {};
  const site = headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return false;
  const host = headers.host;
  const origin = headers.origin;
  if (origin) {
    if (typeof host !== 'string' || !/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host)) return false;
    const scheme = !req.socket?.encrypted && /^(?:localhost|127\.0\.0\.1)(?::|$)/i.test(host) ? 'http:' : 'https:';
    try {
      const value = new URL(origin);
      return value.origin === origin && value.protocol === scheme && value.host.toLowerCase() === host.toLowerCase();
    } catch { return false; }
  }
  return !site && !headers.cookie && /^Bearer \S+$/.test(headers.authorization || '');
}
