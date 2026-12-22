// Languages. The English text is the key, so anything without a translation shows in English.
// Position names, team names and event names are never translated.
export const LANGS = { en: ['EN', 'English', 'en-GB'], uk: ['UA', 'Українська', 'uk-UA'], ru: ['RU', 'Русский', 'ru-RU'] };
// English forms for one item. The other languages keep their forms in data/i18n.
const ONE = {
  '{n} lineups': '{n} lineup', '{n} lineups at this spot': '{n} lineup at this spot', '{n} lineups at or from {name}': '{n} lineup at or from {name}', '{n} lineups at or from here': '{n} lineup at or from here', '{n} lineups at {where}': '{n} lineup at {where}',
  '{n} tutorials also fit.': '{n} tutorial also fits.', '{n} recorded pro throws also fit.': '{n} recorded pro throw also fits.',
  '{n} more lineups are hidden because a map update may have changed the spot.': '{n} more lineup is hidden because a map update may have changed the spot.',
  '{n} lineups that may be outdated are included and marked.': '{n} lineup that may be outdated is included and marked.',
};
let lang = 'en', dict = {}, patterns = [], plural = new Intl.PluralRules('en');

export const current = () => lang;
export const locale = () => LANGS[lang][2];

/** The saved choice, or the first browser language this site has, or English. */
export function pick(saved) {
  if (LANGS[saved]) return saved;
  for (const l of navigator.languages || []) { const k = l.slice(0, 2).toLowerCase(); if (LANGS[k]) return k; }
  return 'en';
}

export async function setLang(next) {
  let d = { ui: {}, text: {}, patterns: [] };
  if (next !== 'en') {
    const r = await fetch(`data/i18n/${next}.json`);
    if (!r.ok) throw new Error(`${next}: ${r.status}`);
    d = await r.json();
  }
  lang = next; dict = { ...d.text, ...d.ui };
  patterns = d.patterns.map(([from, to]) => [new RegExp(from), to]);
  plural = new Intl.PluralRules(next);
  document.documentElement.lang = next;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-t-label]').forEach(e => e.setAttribute('aria-label', t(e.dataset.tLabel)));
}

/** Translate a text. `p` fills the {names} in it, and p.n also picks the plural form. */
export function t(s, p) {
  let v = dict[s];
  if (v === undefined) {
    const m = patterns.find(([from]) => from.test(s));
    v = m ? s.replace(...m) : p?.n === 1 && lang === 'en' && ONE[s] || s;
  }
  if (typeof v === 'object') v = v[plural.select(p.n)] ?? v.many;
  return p ? v.replace(/\{(\w+)\}/g, (all, k) => p[k] ?? all) : v;
}

export const num = n => n.toLocaleString(locale());
