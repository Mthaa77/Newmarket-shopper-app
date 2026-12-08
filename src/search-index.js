export function normalizeSearch(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ');
}
const searchSynonyms = {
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
  const normalized = normalizeSearch(query).trim();
  const words = normalized.split(/\s+/).filter(Boolean);
  if (!words.length) return query.trim() ? [] : items.slice();
  return items.map((item, index) => {
    const { name, unit, category, text, names, tokens } = searchable(item);
    const matchScores = words.map(word => {
      if (names.some(token => token.startsWith(word)) || unit === word) return 4;
      if ((Object.hasOwn(searchSynonyms, word) ? searchSynonyms[word] : []).some(alias => text.includes(alias)) || category.includes(word)) return 3;
      if (text.includes(word)) return 2;
      if (/^[a-z]{5,}$/.test(word) && tokens.some(token => token.length >= 5 && oneEditApart(word, token))) return 1;
      return 0;
    });
    const exact = name === normalized || unit === normalized ? 100 : name.startsWith(normalized) ? 50 : 0;
    return {item, index, score:matchScores.every(Boolean) ? exact + matchScores.reduce((sum, score) => sum + score, 0) : -1};
  }).filter(result => result.score >= 0).sort((a,b) => b.score - a.score || String(a.item.name || '').localeCompare(String(b.item.name || '')) || String(a.item.id || '').localeCompare(String(b.item.id || '')) || a.index - b.index).map(result => result.item);
}
