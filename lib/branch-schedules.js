import { tenantRecords } from '../src/tenants.js';

// Public branch pages reviewed on 22 December 2026. Retain a link for
// shoppers. A centre edit supersedes a whole row, including blank fields.
// Do not infer a store's holiday schedule from its Sunday or centre hours.
const published = (source, weekday, saturday, sunday, friday=weekday, exceptionHours) => ({
  source, hours:[weekday,saturday,sunday,''],
  ...(friday!==weekday ? {weekdays:[weekday,weekday,weekday,weekday,friday]} : {}),
  ...(exceptionHours ? {exceptionHours} : {}),
});
const listings = {
  'mugg-and-bean':published('https://locations.muggandbean.co.za/restaurants-MallatNewmarket-MuggBeanNewMarket',
    '07:00–19:00','08:00–18:00','08:00–18:00','07:00–20:00'),
  'food-lovers-market':published('https://foodloversmarket.co.za/stores/gauteng/food-lovers-market-newmarket',
    '08:00–18:00','08:00–18:00','08:00–18:00'),
  // These are Dis-Chem store hours only. Services have individual hours.
  'dis-chem':published('https://www.dischem.co.za/new-market-mall-pharmacy',
    '09:00–18:00','08:00–17:00','09:00–16:00'),
  'panarottis':published('https://www.panarottis.com/za/find-a-restaurant/panarottis-alberton',
    '09:00–21:00','09:00–22:00','09:00–20:00','09:00–22:00'),
  'romans-pizza':published('https://romanspizza.co.za/store-locator/206188d0-24b9-43ad-ab86-4681f00b15f6',
    '10:00–21:00','10:00–22:00','10:00–21:00','10:00–22:00'),
  'rocomamas':published('https://rocomamas.com/za/restaurants/gauteng/rocomamas-newmarket-mall',
    '10:00–21:00','09:00–22:00','09:00–21:00','09:00–22:00'),
  'milky-lane':published('https://locations.milkylane.co.za/restaurants-Alberton-MilkyLaneNewMarket',
    '10:00–18:00','09:00–20:00','09:00–18:00','10:00–20:00'),
  'wimpy':published('https://locations.wimpy.co.za/restaurants-MallAtNewMarket-WimpyNewMarket',
    '07:00–18:00','07:00–18:00','08:00–16:00'),
  'debonairs-pizza':published('https://locations.debonairspizza.co.za/restaurants-MallatNewmarket-DebonairsPizzaNewMarket',
    '10:00–20:30','10:00–21:00','10:00–20:00','10:00–21:00'),
  'bargain-books':published('https://bargainbooks.co.za/stores/mall-at-newmarket',
    '09:00–18:00','09:00–17:00','09:00–17:00','09:00–18:00',{
      '2026-12-22':'09:00–19:00','2026-12-23':'09:00–19:00','2026-12-24':'09:00–18:00',
      '2026-12-25':'Closed','2026-12-26':'09:00–15:00','2026-12-27':'09:00–15:00',
      '2026-12-28':'09:00–18:00','2026-12-29':'09:00–18:00','2026-12-30':'09:00–18:00',
      '2026-12-31':'09:00–18:00','2027-01-01':'09:00–14:00','2027-01-02':'09:00–17:00',
    }),
};

// The preview reads these defaults without writing over centre records or
// requiring a presenter session. Avoid copying branch URLs from user input.
export function withPublishedSchedules(records) {
  const result={...records};
  for (const [id,name,,,unit,phone,,description] of tenantRecords) {
    if (Object.hasOwn(records,id) || !Object.hasOwn(listings,id)) continue;
    const {source,...schedule}=listings[id];
    result[id]={name,phone,unit,description,...schedule,branchSource:source,reviewedOn:'2026-12-22'};
  }
  return result;
}
