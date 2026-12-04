export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).end();
  }

  // Only expose keys explicitly configured for browser use.
  const apiKey = process.env.GOOGLE_MAPS_BROWSER_KEY?.trim()
    || process.env.VITE_GOOGLE_MAPS_API_KEY?.trim()
    || '';
  return res.json({ apiKey });
}
