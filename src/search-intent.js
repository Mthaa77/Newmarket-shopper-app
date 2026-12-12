import { normalizeSearch } from './search-index.js';

export function searchIntent(query, places, openOnly = false) {
  const openNow = /\bopen\s+now\b/i;
  const term = query.replace(/\bopen\s+now\b/gi, ' ').trim();
  const near = /^(.*?)\bnear\s+(.+)$/i.exec(term);
  const anchorName = near ? normalizeSearch(near[2]).trim() : '';
  const anchor = anchorName ? places.find(place =>
    [place.name, place.referenceName].some(name => name && normalizeSearch(name).trim() === anchorName)) : undefined;
  if (!anchor && anchorName.length >= 3) {
    const choices = places.filter(p => normalizeSearch(p.name).trim().startsWith(anchorName));
    if (choices.length > 1) return {term:near[1].trim(),choices,openOnly:openOnly || openNow.test(query)};
    if (choices.length === 1) return {term:near[1].trim(),anchor:choices[0],openOnly:openOnly || openNow.test(query)};
  }
  return { term: anchor ? near[1].trim() : term, anchor, openOnly: openOnly || openNow.test(query) };
}
