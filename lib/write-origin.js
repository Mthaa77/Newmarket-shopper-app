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
  return !Object.keys(headers).some(name => name.startsWith('sec-fetch-')) && !headers.cookie && /^Bearer \S+$/.test(headers.authorization || '');
}

// Shared by the Express adapter and the platform's parsed-body handlers.
// Cover data is capped at 300,000 characters by campaign-image.js.
export function acceptRequest(req, res) {
  if (req.method === 'GET') return true;
  function reject(status, error) {
    res.status(status).json({ error });
    return false;
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return reject(405, 'Use GET or POST.');
  }
  if (!allowedWrite(req)) return reject(403, 'Use the Newmarket app to submit this request.');
  const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return reject(415, 'Send a JSON request.');
  const maxBytes = 512 * 1024;
  if (Number(req.headers['content-length']) > maxBytes) return reject(413, 'Request too large.');
  const { body } = req;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return reject(400, 'Expected a JSON object.');
  let size;
  try {
    size = Buffer.byteLength(JSON.stringify(body));
  } catch {
    return reject(400, 'Invalid JSON request.');
  }
  if (size > maxBytes) return reject(413, 'Request too large.');
  return true;
}
