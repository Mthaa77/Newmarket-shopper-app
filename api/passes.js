import { isIP } from 'node:net';
import qrcode from 'qrcode-generator';
import { findPlace } from '../src/data.js';
import { passCode } from '../src/pass-format.js';
import { pathFor } from '../src/ui.js';
import { promotionStorage } from '../lib/promotion-storage.js';
import { namedAccounts, studioActor } from '../lib/studio-access.js';
import { requestOrigin } from '../lib/request-origin.js';
import { allowedWrite } from '../lib/write-origin.js';
import {
  bearer, claimPass, confirmPass, issueStaffKey, passStatus, publicPass, setPassLimit,
  staffAuthorized, verifiedKey,
} from '../lib/weekend-passes.js';

const errors = {
  invalid: [400, 'Check the voucher details and try again.'],
  missing: [404, 'Pass or campaign unavailable.'],
  inactive: [409, 'This campaign is currently unavailable for Weekend Passes.'],
  'below-stock-used': [409, 'The limit must cover vouchers already reserved or redeemed.'],
  'sold-out': [409, 'All passes are currently reserved or redeemed.'],
  expired: [410, 'This pass expired. The shopper can try to claim a new pass.'],
  'wrong-store': [409, 'This pass belongs to another store.'],
  unauthorized: [401, 'Enter the staff key issued for this store.'],
  'rate-limit': [429, 'Too many claims from this connection. Try again shortly.'],
  busy: [503, 'The pass service is busy. Please retry.'],
};

function response(res, [result, record]) {
  if (result === 'ok' || result === 'already-redeemed') {
    return res.json(record ? { pass: publicPass(record), alreadyRedeemed: result === 'already-redeemed' } : { ok: true });
  }
  const [status, error] = errors[result] || errors.busy;
  return res.status(status).json({ error, reason: result });
}

function passQr(req, res) {
  const { qr, store } = req.query;
  if (!passCode(qr) || !findPlace(store)) return res.status(400).end();
  const code = qrcode(0, 'M');
  code.addData(requestOrigin(req) + '/' + pathFor('redeem-pass', store, qr));
  code.make();
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.send(code.createSvgTag({ cellSize: 6, margin: 24, scalable: true }));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return passQr(req, res);
  if (req.method !== 'POST') return res.status(405).end();
  if (!allowedWrite(req)) return res.status(403).json({ error: 'Use the Newmarket app to submit this request.' });
  const storage = promotionStorage();
  if (storage.mode !== 'live') {
    return res.status(503).json({ error: 'Weekend Passes require shared campaign storage.' });
  }
  const body = req.body || {};
  const secret = bearer(req);
  try {
    if (body.action === 'claim') {
      const address = req.headers['x-vercel-forwarded-for'];
      return response(res, await claimPass(storage, body, isIP(address || '') ? address : ''));
    }
    if (body.action === 'status') return response(res, await passStatus(storage, body));
    const named = namedAccounts();
    const actor = named ? await studioActor(req, storage) : null;
    if (body.action === 'settings' || body.action === 'staff-key') {
      if (named ? actor?.role !== 'marketing' : !verifiedKey(secret, storage.adminKey)) return res.status(403).json({ error: 'Marketing access required.' });
      if (body.action === 'settings') return response(res, await setPassLimit(storage, body, Date.now(), actor));
      if (named) return res.status(403).json({ error: 'Issue a named retailer account in Staff access.' });
      if (!findPlace(body.store)) return response(res, ['invalid']);
      const staffKey = await issueStaffKey(storage, body.store);
      return res.json({ staffKey });
    }
    if (!findPlace(body.store)) return response(res, ['invalid']);
    if (named) {
      if (actor?.role !== 'retailer' || actor.store !== body.store) {
        return res.status(401).json({ error: 'Sign in with your retailer account for this store.' });
      }
      if (body.action === 'staff-login') return response(res, ['ok']);
      if (body.action === 'redeem') return response(res, await confirmPass(storage, body, '', Date.now(), actor));
      return response(res, ['invalid']);
    }
    if (body.action === 'staff-login') {
      return response(res, [await staffAuthorized(storage, body.store, secret) ? 'ok' : 'unauthorized']);
    }
    if (body.action === 'redeem') return response(res, await confirmPass(storage, body, secret));
    return response(res, ['invalid']);
  } catch {
    return response(res, ['busy']);
  }
}
