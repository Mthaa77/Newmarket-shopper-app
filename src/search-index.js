export function normalizeSearch(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ');
}
const searchSynonyms = {
  // Local shopper vocabulary and common errands, including Afrikaans and isiZulu.
  apteek:['pharmacy'], ikhemisi:['pharmacy'], umuthi:['pharmacy'],
  koffie:['cafe','coffee'], ikhofi:['coffee'], kos:['restaurant','groceries'], ukudla:['restaurant','groceries'],
  eet:['restaurant'], brood:['supermarket'], groente:['fresh produce','supermarket'],
  kruideniersware:['groceries'], klere:['fashion'], izingubo:['fashion'], skoene:['footwear'],
  imali:['banking'], banke:['banking'], haarsny:['barber'],
  woolies:['woolworths'], dischem:['dis chem'], checkershyper:['checkers hyper'],
  stationery:['stationery'], airtime:['mobile'], data:['mobile connectivity'],
  clothes:['fashion'], clothing:['fashion'], shoes:['footwear'], jeans:['fashion'],
  takkies:['footwear','sports apparel'], sneakers:['footwear','sports apparel'], trainers:['footwear','sports apparel'],
  boots:['footwear','outdoor equipment'], running:['sports apparel','fitness'],
  vegetables:['fresh produce','supermarket'], fruit:['fresh produce','supermarket'], veggies:['fresh produce','supermarket'],
  laptop:['computers'], headphones:['electronics'], screen:['repairs','electronics'], coffeehouse:['cafe'],
  muggandbean:['mugg bean'], pnp:['pick n pay'], nando:['nandos'], picknpay:['pick n pay'],
  supper:['restaurants'], dinner:['restaurants'], date:['restaurants'],
  kids:['family dining','toys'], family:['family dining','toys'],
  grocery:['groceries','supermarket'], groceries:['supermarket','fresh produce'], breakfast:['breakfast','cafes'],
  pizza:['pizza'], burger:['burgers'], takeaway:['quick bites'], sushi:['sushi'],
  shoe:['footwear'], phone:['mobile'], phones:['mobile'], cellphone:['mobile'], charger:['electronics','mobile'], cashpoint:['bank','atms'],
  painkillers:['pharmacy'], nappies:['pharmacy','supermarket'], lunchbox:['groceries','supermarket'],
  haircut:['barber'], prescription:['pharmacy'], prescriptions:['pharmacy'],
  toilet:['washroom'], toilets:['washroom'], loo:['washroom'], restroom:['washroom'],
  wheelchair:['accessibility'], pram:['accessibility'],
  chemist:['pharmacy'],
  meds:['pharmacy','health'],
  medicine:['pharmacy','health'],
  scripts:['pharmacy'],
  checkrs:['checkers'],
  atm:['bank','atms'],
  cash:['bank','atms'],
  money:['bank','atms'],
  specs:['optometrist','optical','eyewear'],
  glasses:['optometrist','optical','eyewear'],
  eyes:['optometrist','optical','eyewear'],
  optom:['optometrist','optical'],
  coffee:['cafe','cafes','coffee'],
  latte:['cafe','cafes','coffee'],
  espresso:['cafe','cafes','coffee'],
  hardware:['hardware','builders','plumbing','diy'],
  tools:['hardware','builders','diy'],
  diy:['hardware','builders'],
  braai:['groceries','butchery','biltong','meat'],
  meat:['groceries','biltong','steakhouse'],
  hair:['barber','beauty','salon'],
  nails:['nail','beauty'],
  gym:['fitness'],
  workout:['fitness'],
  wifi:['tech','mobile','connectivity'],
};
// Allow one insertion, deletion or substitution only for longer words.
function oneEditApart(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length >= b.length) i++;
    if (b.length >= a.length) j++;
  }
  return edits + Number(i < a.length || j < b.length) <= 1;
}
const indexed = new WeakMap();

function searchable(item) {
  const fields = [item.name, item.unit, item.category, item.description, item.group];
  const cached = indexed.get(item);
  if (cached && fields.every((field, i) => field === cached.fields[i])) return cached;
  const [name, unit, category] = fields.slice(0, 3).map(value => normalizeSearch(value || '').trim());
  const text = normalizeSearch([...fields, item.group === 'dine' ? 'lunch food meal restaurant' : ''].join(' '));
  const entry = { fields, name, unit, category, text, names: name.split(/\s+/), tokens: text.trim().split(/\s+/) };
  indexed.set(item, entry);
  return entry;
}

export function findMatches(items, query) {
  const normalized = normalizeSearch(query).trim().replace(/^(?:unit|shop|store|winkel)\s+(?:no\s+|number\s+)?(?=\d)/,'');
  // A numbered request is a unit lookup. A street or lot number such as
  // 1611/0002 should not outrank (or appear alongside) shops in unit 11.
  if (/^\d+[a-z]?$/.test(normalized) && items.some(item=>item.unit)) {
    const matches = items.filter(item=>searchable(item).unit === normalized);
    if (matches.length) return matches.sort((a,b)=>a.name.localeCompare(b.name,'en-ZA'));
    const number = Number(normalized);
    return Number.isInteger(number) ? items.filter(item=>{
      const range = /^(\d+)\s*[-–]\s*(\d+)$/.exec(item.unit);
      return range && number>=Number(range[1]) && number<=Number(range[2]);
    }) : [];
  }
  const words = normalized
    .replace(/^(coffee|koffie|ikhofi|cake|clothes|clothing|grocery|book|shoe|hardware|phone|pet|sport|sports) (?:shop|store)$/, '$1')
    .replace(/^mugg (?:and|n) bean$/, 'mugg bean').split(/\s+/).filter(Boolean);
  if (!words.length) return query.trim() ? [] : items.slice();
  const results = items.map((item, index) => {
    const { name, unit, category, text, names, tokens } = searchable(item);
    const matchScores = words.map(word => {
      if (names.some(token => token.startsWith(word)) || unit === word) return 4;
      if ((Object.hasOwn(searchSynonyms, word) ? searchSynonyms[word] : []).some(alias => text.includes(alias)) || category.includes(word)) return 3;
      if (text.includes(word)) return 2;
      if (/^[a-z]{5,}$/.test(word) && tokens.some(token => token.length >= 5 && oneEditApart(word, token))) return 1;
      return 0;
    });
    const exact = name === normalized || unit === normalized ? 100 : name.startsWith(normalized) ? 50 : 0;
    const relevant = ['groceries','grocery','kruideniersware','veg','fruit','vegetables','veggies'].includes(normalized) && /supermarket|fresh produce/.test(text) ? 6 : 0;
    return {item, index, fuzzy:matchScores.includes(1), score:matchScores.every(Boolean) ? exact + relevant + matchScores.reduce((sum, score) => sum + score, 0) : -1};
  }).filter(result => result.score >= 0);
  // Typo tolerance is a fallback. Do not mix e.g. “books” into a search for boots.
  const direct = results.filter(result=>!result.fuzzy);
  return (direct.length ? direct : results).sort((a,b) => b.score - a.score || String(a.item.name || '').localeCompare(String(b.item.name || '')) || String(a.item.id || '').localeCompare(String(b.item.id || '')) || a.index - b.index).map(result => result.item);
}
