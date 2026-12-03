export const today = (date = new Date()) => new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Johannesburg',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export const active = (c, day = today()) => c.status === 'approved' && c.start <= day && day <= c.end;
export const ordered = items => [...items].sort((a,b) => Number(b.featured)-Number(a.featured) || (b.featuredAt||0)-(a.featuredAt||0) || b.start.localeCompare(a.start) || a.title.localeCompare(b.title));
export const covers = ['dining','coffee','groceries','shop','beauty','fitness','jewellery','services'];
export function samples(day = today()){
  const end = new Date(day+'T12:00:00Z');
  end.setUTCDate(end.getUTCDate()+6);
  return [['mugg-and-bean','Make time for lunch','dining'],['food-lovers-market','Fresh picks for your basket','groceries'],['seattle-coffee-company','Your next coffee stop','coffee']].map(([store,title,cover],i)=>({id:'preview-'+i,store,title,cover,terms:'Illustrative campaign for the shopper preview. No retailer discount is available.',start:day,end:today(end),period:i===1?'Monthly':'Weekly',status:'approved',featured:i===0,preview:true}));
}

// Public sample offers live only in the shopper UI and never enter the campaign store.
export const sampleOffer = offer => Boolean(offer?.preview && /^preview-[0-2]$/.test(offer.id));
export function shopperOffers(items, day = today()) {
  return items.some(offer => active(offer, day)) ? items : [...items, ...samples(day)];
}
