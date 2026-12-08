import qrcode from 'qrcode-generator';
import { courtFor } from '../src/exhibition-records.js';
import { wayfindingPoint } from '../src/wayfinding-points.js';
import { requestOrigin } from '../lib/request-origin.js';

const courtRoute = value => /^court-[1-4]$/.test(value) && courtFor(value.slice(6));
const campaignPath = /^\/p\/[a-f0-9-]{36}\?s=[a-f0-9]{12}$/;

export default function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  res.setHeader('Cache-Control', 'no-store');
  if (typeof req.query.qr === 'string') {
    const path = req.query.qr;
    const map = path.startsWith('/map/') && (wayfindingPoint(path.slice('/map/'.length)) || courtRoute(path.slice('/map/'.length)));
    if (!map && !campaignPath.test(path)) return res.status(400).end();
    const code = qrcode(0, 'M');
    code.addData(requestOrigin(req) + path);
    code.make();
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(code.createSvgTag({ cellSize: 6, margin: 24, scalable: true }));
  }
  const court = typeof req.query.point === 'string' ? courtRoute(req.query.point) : null;
  if (court) return res.redirect(302, `/#/site-plan/courts/${court.id}`);
  const point = wayfindingPoint(req.query.point);
  if (!point) return res.status(404).end();
  return res.redirect(302, `/#/navigate/from/${point.id}/sign`);
}
