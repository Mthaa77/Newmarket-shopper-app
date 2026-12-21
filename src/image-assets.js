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
const campaignCovers = {shop:'fashion',groceries:'groceries',dining:'dining',coffee:'coffee',
  fitness:'fitness',beauty:'beauty',services:'services'};
export const campaignCover = key => Object.hasOwn(campaignCovers,key)
  ? '/public/media/discover/'+campaignCovers[key]+'.webp' : categoryImage(key);
export const campaignImage = campaign => campaign.photo || campaign.imageUrl || campaignCover(campaign.cover);

const tenantPhotos = {
  'checkers-hyper': {url:'/public/media/checkers-directory.webp', label:'Mall directory image', isBrand:true},
  'food-lovers-market': {url:'/public/media/food-lovers-brand.webp', label:'Retailer brand mark', isBrand:true},
  'mugg-and-bean': {url:cafe, label:'Mugg & Bean at Newmarket'},
};
export const tenantImage = id => Object.hasOwn(tenantPhotos, id) ? tenantPhotos[id] : null;


// Editorial images represent categories, separate from the actual store photos above.
export const groupPhotos = {shop:'fashion', dine:'dining', entertain:'fitness', services:'services'};
const activityPhotos = {
  'Groceries':'groceries', 'Fashion & footwear':'fashion', 'Home & hardware':'decor',
  'Tech & mobile':'technology', 'Sports & outdoors':'fitness', 'Restaurants':'lunch',
  'Quick bites':'pizza', 'Cafés':'coffee', 'Fitness':'fitness', 'Banking & ATMs':'services',
  'Health & personal care':'beauty',
};
export const editorialImage = ({group,category}) => {
  const key = activityPhotos[category] || groupPhotos[group];
  return key ? '/public/media/discover/' + key + '.webp' : exterior;
};
