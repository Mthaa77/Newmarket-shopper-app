export const today = (date = new Date()) => new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Johannesburg',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export const active = (c, day = today()) => c.status === 'approved' && c.start <= day && day <= c.end;
export const ordered = items => [...items].sort((a,b) => Number(b.featured)-Number(a.featured) || (b.featuredAt||0)-(a.featuredAt||0) || b.start.localeCompare(a.start) || a.title.localeCompare(b.title));
export const covers = ['dining','coffee','groceries','shop','beauty','fitness','jewellery','services'];
export function samples(day = today()){
  const offsetDay = offset => {
    const end = new Date(day+'T12:00:00Z');
    end.setUTCDate(end.getUTCDate() + offset);
    return today(end);
  };
  const definitions = [
    ['mugg-and-bean','Make time for lunch','dining','Weekly',6,true],
    ['food-lovers-market','Fresh picks for your basket','groceries','Monthly',6,false],
    ['seattle-coffee-company','Your next coffee stop','coffee','Weekly',5,false],
    ['woolworths','Seasonal wardrobe & fresh food edit','shop','Weekly',5,false],
    ['virgin-active','Mid-week training & wellness preview','fitness','Monthly',6,false],
    ['dis-chem','Vitamin, pharmacy & clinic showcase','beauty','Weekly',3,false],
    ['builders-warehouse','Weekend DIY & garden project picks','shop','Monthly',2,false],
  ];
  return definitions.map(([store,title,cover,period,days,featured],i)=>({
    id:'preview-'+i,
    store,
    title,
    cover,
    terms:'Illustrative campaign for the shopper preview. No retailer discount is available.',
    start:day,
    end:offsetDay(days),
    period,
    status:'approved',
    featured,
    preview:true,
  }));
}

// Public sample offers live only in the shopper UI and never enter the campaign store.
export const sampleOffer = offer => Boolean(offer?.preview && /^preview-\d+$/.test(offer.id));
export function shopperOffers(items, day = today()) {
  return items.some(offer => active(offer, day)) ? items : [...items, ...samples(day)];
}
