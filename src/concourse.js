// These five frontages are the only endpoints traced in the court walkthrough.
// Keep shopper links, the 3D page and known plan differences in sync.
export const stops = {
  'checkers-hyper': ['Checkers forecourt', [694, 308]],
  'food-lovers-market': ['Food Lover’s frontage', [887, 242]],
  'mugg-and-bean': ['Mugg & Bean frontage', [754, 309]],
  'fnb-and-atms': ['FNB frontage', [725, 324]],
  'incredible-connection': ['Incredible Connection frontage', [765, 303]],
};

export const issues = {
  'dis-chem': 'The directory and 2026 plan list shop 9. The 2024 brochure lists 10.',
  'mr-price-home': 'The directory lists Mr Price Home at 59. The brochure shows Decathlon.',
  'seattle-coffee-company': 'The directory lists 5–7. The app says “At Food Lover’s Market”.',
  spur: 'The directory lists 39–41. The brochure plan shows 41–42.',
  'the-crazy-store': 'The directory lists 19A. The brochure shows 19B nearby.',
};

export function walkthroughHref(place) {
  if (!place || !Object.hasOwn(stops,place.id) || place.mapUnitChanged) return '';
  return '/public/navigate/?shop=' + encodeURIComponent(place.id);
}
