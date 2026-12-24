import qrcode from 'qrcode-generator';

// Only the fragment contains the code. Scanning opens the retailer screen;
// redemption still needs a valid retailer session and explicit confirmation.
export function passSvg(origin, store, code) {
  const qr = qrcode(0, 'M');
  qr.addData(origin + '/#/redeem-pass/' + encodeURIComponent(store) + '/' + encodeURIComponent(code));
  qr.make();
  return qr.createSvgTag({ cellSize: 6, margin: 24, scalable: true });
}
