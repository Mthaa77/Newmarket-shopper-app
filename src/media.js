import { safe } from './ui.js';

const site = 'https://www.mallatnewmarket.co.za';
const expansionArticle = 'https://www.citizen.co.za/alberton-record/news-headlines/local-news/2023/10/03/mall-at-newmarket-celebrates-centres-expansion/';
const solarProject = 'https://sunbirdsolar.co.za/projects/mall-at-newmarket';

export const photos = {
  exterior:{url:'/public/media/newmarket-exterior.webp', source:site+'/images/slider3/LandingPagepicture49.jpeg', alt:'Mall at Newmarket exterior and parking area in Alberton', label:'The mall exterior', credit:'Mall at Newmarket'},
  entrance:{url:'/public/media/newmarket-entrance.webp', source:site+'/images/gallery/mall-newmarket_entrance.jpg', alt:'The Mall at Newmarket entrance and horse sculpture at sunset', label:'The main entrance', credit:'Mall at Newmarket'},
  interior:{url:'/public/media/newmarket-interior.webp', source:expansionArticle, alt:'The renovated corridor inside Mall at Newmarket', label:'Inside Newmarket', credit:'Mall at Newmarket via Alberton Record'},
  cafe:{url:'/public/media/newmarket-cafe.webp', source:site+'/images/slider/26-mug-n-bean.jpg', alt:'Mugg & Bean seating inside Mall at Newmarket', label:'Mugg & Bean', credit:'Mall at Newmarket'},
  aerial:{url:'/public/media/newmarket-aerial.webp', source:solarProject, alt:'Aerial view of the Mall at Newmarket roof and surrounding area', label:'Newmarket from above', credit:'Sunbird Solar'},
  forecourt:{url:'/public/media/newmarket-forecourt.webp', source:site+'/images/headers/Newmarket-home.jpg', alt:'Newmarket storefronts and forecourt from the car park', label:'The forecourt', credit:'Mall at Newmarket'},
  expansion:{url:'/public/media/newmarket-expansion.webp', source:expansionArticle, alt:'Mall at Newmarket entrance photographed for the 2023 expansion', label:'The 2023 expansion', credit:'Mall at Newmarket via Alberton Record'},
  layout:{url:'public/media/mall-map-reference.jpg', alt:'Reference map with shop units, parking, entrances and access roads', label:'Reference mall layout'},
};

export function mallImage(key,{eager = false} = {}) {
  const photo = photos[key];
  const source = photo.source ? ` <a href="${safe(photo.source)}" target="_blank" rel="noopener noreferrer">Open source</a>` : '';
  return `<div class="source-media"><img class="media" src="${photo.url}" alt="${safe(photo.alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}><p class="source-fallback">${safe(photo.label)}${source}</p></div>`;
}
