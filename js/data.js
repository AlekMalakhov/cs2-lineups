const cache = new Map();

async function json(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(path).then(r => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      return r.json();
    }).catch(e => { cache.delete(path); throw e; }));
  }
  return cache.get(path);
}

export const loadMaps = () => json('data/maps.json');

export async function loadMap(id) {
  const [lineups, callouts] = await Promise.all([json(`data/lineups/${id}.json`), json(`data/callouts/${id}.json`)]);
  return { lineups, callouts };
}

export const isStale = l => l.currency.status === 'recheck';

const words = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
const starts = (hay, needles) => needles.every(n => hay.some(w => w.startsWith(n)));
const NEAR = 55; // radar pixels, about one callout

export const isNear = (p, c, r = NEAR) => p.level === c.level && Math.hypot(p.x - c.x, p.y - c.y) <= r;

export function findCallouts(callouts, q) {
  const n = words(q);
  if (!n.length) return callouts;
  return callouts.filter(c => [c.name, ...c.aliases].some(t => starts(words(t), n)));
}

const TYPE_WORDS = { smoke: 'smoke', molotov: 'molotov molly incendiary fire', flash: 'flash flashbang', he: 'he grenade nade' };

/** Search by position name. A community name such as "Truck" finds lineups near that callout too. */
export function searchLineups(lineups, callouts, q) {
  const n = words(q);
  if (!n.length) return lineups;
  const spots = findCallouts(callouts, q);
  return lineups.filter(l =>
    starts(words(`${l.target} ${l.from} ${TYPE_WORDS[l.type]}`), n) ||
    spots.some(c => isNear(l.to, c, 40) || isNear(l.start, c, 40)));
}
