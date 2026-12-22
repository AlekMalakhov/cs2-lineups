#!/usr/bin/env node
// Checks the data files. Run from the project folder: node tools/validate.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const read = f => JSON.parse(readFileSync(f, 'utf8'));
const errors = [], ids = new Set(), clips = new Set(), byId = new Map();
const { maps } = read('data/maps.json');
const oneOf = (v, list) => list.includes(v);
const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d));
let nLineups = 0, nCallouts = 0;

for (const map of maps) {
  const inside = p => p && p.x >= 0 && p.x <= 1024 && p.y >= 0 && p.y <= 1024 && map.radar[p.level];
  for (const f of Object.values(map.radar)) if (!existsSync(f)) errors.push(`${map.id}: missing radar ${f}`);

  const names = new Set();
  for (const c of read(`data/callouts/${map.id}.json`)) {
    nCallouts++;
    const bad = m => errors.push(`${map.id} callout ${c.id}: ${m}`);
    if (names.has(c.id)) bad('repeated id');
    names.add(c.id);
    if (!c.name || !Array.isArray(c.aliases)) bad('needs a name and a list of aliases');
    if (!inside(c)) bad('position is outside the radar');
    for (const [lang, list] of Object.entries(c.regional || {})) {
      if (!oneOf(lang, ['uk', 'ru']) || !list.length) bad('regional names need a language and a list');
      if (!map.regionalSources.some(s => s.lang === lang)) bad(`no source for the ${lang} names of this map`);
    }
  }
  for (const c of read(`data/callouts/${map.id}.json`)) if (c.pair && !names.has(c.pair)) errors.push(`${map.id} callout ${c.id}: unknown pair ${c.pair}`);

  for (const l of read(`data/lineups/${map.id}.json`)) {
    nLineups++;
    const bad = m => errors.push(`${l.id}: ${m}`);
    if (ids.has(l.id)) bad('repeated id');
    ids.add(l.id);
    byId.set(l.id, l);
    if (!oneOf(l.difficulty, ['easy', 'medium', 'hard'])) bad('unknown difficulty');
    if (l.essential && l.currency.status === 'recheck') bad('an essential lineup may be outdated');
    if (l.map !== map.id) bad('is in the wrong file');
    if (!oneOf(l.type, ['smoke', 'molotov', 'flash', 'he'])) bad('unknown type');
    if (!oneOf(l.side, ['t', 'ct', 'both'])) bad('unknown side');
    if (!map.areas.includes(l.area)) bad(`unknown area ${l.area}`);
    for (const k of ['target', 'from', 'startText', 'aimText', 'throwText', 'technique', 'movement', 'purpose']) if (!l[k]) bad(`missing ${k}`);
    if (!inside(l.to) || !inside(l.start)) bad('position is outside the radar');
    if (!oneOf(l.kind, ['tutorial', 'pro-reconstruction'])) bad('unknown kind');
    if (!l.video.mp4?.startsWith('https://')) bad('missing video');
    if (clips.has(l.video.mp4)) bad('uses the same video as another lineup');
    clips.add(l.video.mp4);
    if (!l.source.url?.startsWith('https://') || !isDate(l.source.published)) bad('missing source link or date');
    if (l.verification.source.status !== 'verified' || l.verification.video.status !== 'verified') bad('source and video must both be verified');
    if (!oneOf(l.verification.inGame.status, ['not-tested', 'third-party-replay', 'seen-in-pro-matches'])) bad('unknown in-game status');
    if (!oneOf(l.currency.status, ['current', 'no-change-found', 'recheck']) || !l.currency.note) bad('missing map version check');
    const c = l.chapters && Object.values(l.chapters).filter(v => v != null);
    if (c && c.some((v, i) => i && v < c[i - 1])) bad('chapters are out of order');
  }
}
const executes = read('data/executes.json');
for (const e of executes) {
  const bad = m => errors.push(`execute ${e.id}: ${m}`);
  if (!maps.some(m => m.id === e.map) || !e.name || !e.purpose || !e.source?.url?.startsWith('https://')) bad('needs a map, name, purpose and source');
  for (const s of e.steps) {
    const l = byId.get(s.lineup);
    if (!l || l.map !== e.map) bad(`unknown lineup ${s.lineup}`);
    else if (l.currency.status === 'recheck') bad(`${s.lineup} may be outdated`);
  }
}
const teams = read('data/team-tactics.json'), tacticIds = new Set(executes.map(e => e.id));
for (const x of teams.tactics) {
  const bad = m => errors.push(`tactic ${x.id}: ${m}`);
  if (tacticIds.has(x.id)) bad('repeated id');
  tacticIds.add(x.id);
  if (!maps.some(m => m.id === x.map) || !teams.ranking.teams.includes(x.team) || !oneOf(x.side, ['t', 'ct'])) bad('needs a known map, team and side');
  if (!x.name || !(x.rounds > 0) || !(x.winPct >= 0 && x.winPct <= 100) || !isDate(x.lastUsed) || !x.source.url.startsWith('https://')) bad('needs a name, rounds, win rate, date and source');
  for (const s of x.steps) {
    if (!oneOf(s.type, ['smoke', 'molotov', 'flash', 'he']) || !s.target || !s.from || !s.technique || !s.url.startsWith('https://')) bad('a step is not complete');
    if (!s.lineup) continue;
    const l = byId.get(s.lineup);
    if (!l || l.map !== x.map || l.type !== s.type) bad(`${s.lineup} is not a similar lineup of this map`);
    else if (l.currency.status === 'recheck') bad(`${s.lineup} may be outdated`);
  }
}
// Every text of the content needs a translation. The site shows English where one is missing.
const texts = new Set();
for (const m of maps) {
  for (const c of read(`data/callouts/${m.id}.json`)) if (c.height) texts.add(c.height);
  for (const l of read(`data/lineups/${m.id}.json`)) {
    [l.prepare, l.startText, l.aimText, l.throwText, l.technique, l.movement, l.purpose, l.currency.note, l.verification.inGame.note, l.verification.video.method, l.source.dateLabel, ...l.proUse.map(p => p.text)].forEach(x => x && texts.add(x));
  }
}
for (const e of executes) [e.name, e.purpose, e.note].forEach(x => x && texts.add(x));
for (const x of teams.tactics) [x.name, ...x.steps.map(s => s.technique)].forEach(v => texts.add(v));
const code = readdirSync('js').map(f => readFileSync(`js/${f}`, 'utf8')).join('\n') + readFileSync('index.html', 'utf8');
const used = [...code.matchAll(/\bt\('([^']+)'/g), ...code.matchAll(/data-t(?:-label)?="([^"]+)"/g)].map(m => m[1]);
for (const lang of ['uk', 'ru']) {
  const d = read(`data/i18n/${lang}.json`), pats = d.patterns.map(p => new RegExp(p[0]));
  for (const x of texts) if (!d.text[x] && !pats.some(p => p.test(x))) errors.push(`${lang}: no translation for "${x}"`);
  for (const x of Object.keys(d.text)) if (!texts.has(x)) errors.push(`${lang}: translation of a text that is not used any more: "${x}"`);
  for (const x of new Set(used)) if (!d.ui[x]) errors.push(`${lang}: no translation for the interface text "${x}"`);
  if (!existsSync(`data/i18n/about.${lang}.html`)) errors.push(`${lang}: missing about page`);
}
console.log(`${maps.length} maps, ${nCallouts} callouts, ${nLineups} lineups, ${executes.length} executes, ${teams.tactics.length} team tactics`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('All data files are valid.');
