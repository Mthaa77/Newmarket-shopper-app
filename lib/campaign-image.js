export const maxCoverDataLength = 300000;

export function campaignJpeg(photo) {
  if (typeof photo !== 'string' || photo.length > maxCoverDataLength) return null;
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(photo);
  if (!match || match[1].length % 4 !== 0) return null;
  const bytes = Buffer.from(match[1], 'base64');
  if (bytes.length < 5 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff ||
      bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) return null;
  return bytes;
}

export const campaignImagePath = id => '/api/preview?' + new URLSearchParams({ id, image:'1' });
