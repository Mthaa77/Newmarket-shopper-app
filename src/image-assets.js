// Legacy category keys remain valid for existing campaign records.
const exterior = '/public/media/newmarket-exterior.webp';
const interior = '/public/media/newmarket-interior.webp';
const cafe = '/public/media/newmarket-cafe.webp';

const categoryPhotos = {
  shop: exterior,
  groceries: exterior,
  dining: cafe,
  coffee: cafe,
  parking: exterior,
  fitness: interior,
  beauty: interior,
  jewellery: interior,
  services: interior,
};

export const categoryImage = key => Object.hasOwn(categoryPhotos, key) ? categoryPhotos[key] : exterior;
export const campaignImage = campaign => campaign.photo || campaign.imageUrl || categoryImage(campaign.cover);

const tenantPhotos = {
  'checkers-hyper': {url:'/public/media/checkers-directory.webp', label:'Mall directory image', isBrand:true},
  'food-lovers-market': {url:'/public/media/food-lovers-brand.webp', label:'Retailer brand mark', isBrand:true},
  'mugg-and-bean': {url:cafe, label:'Mugg & Bean at Newmarket'},
};
export const tenantImage = id => Object.hasOwn(tenantPhotos, id) ? tenantPhotos[id] : null;
