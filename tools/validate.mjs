#!/usr/bin/env node
// Checks the data files. Run from the project folder: node tools/validate.mjs
import { readFileSync, existsSync } from 'node:fs';

const read = f => JSON.parse(readFileSync(f, 'utf8'));
const errors = [], ids = new Set(), clips = new Set();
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
  }

  for (const l of read(`data/lineups/${map.id}.json`)) {
    nLineups++;
    const bad = m => errors.push(`${l.id}: ${m}`);
    if (ids.has(l.id)) bad('repeated id');
    ids.add(l.id);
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
console.log(`${maps.length} maps, ${nCallouts} callouts, ${nLineups} lineups`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('All data files are valid.');
