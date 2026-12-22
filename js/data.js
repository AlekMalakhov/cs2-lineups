const cache = new Map();

async function load(path, as) {
  if (!cache.has(path)) {
    cache.set(path, fetch(path).then(r => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      return r[as]();
    }).catch(e => { cache.delete(path); throw e; }));
  }
  return cache.get(path);
}

const json = path => load(path, 'json');
export const loadText = path => load(path, 'text');

export const loadMaps = () => json('data/maps.json');
export const loadExecutes = () => json('data/executes.json');
export const loadTeams = () => json('data/team-tactics.json');

export async function loadMap(id) {
  const [lineups, callouts] = await Promise.all([json(`data/lineups/${id}.json`), json(`data/callouts/${id}.json`)]);
  return { lineups, callouts };
}

export const isStale = l => l.currency.status === 'recheck';

const words = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
const starts = (hay, needles) => needles.every(n => hay.some(w => w.startsWith(n)));
const NEAR = 55; // radar pixels, about one callout

export const isNear = (p, c, r = NEAR) => p.level === c.level && Math.hypot(p.x - c.x, p.y - c.y) <= r;

/**
 * Does the lineup land at, or start from, this callout? Heaven and Hell share one spot on a
 * flat radar, so a lineup that names one of a pair is not counted for the other.
 */
export function touches(l, c, r) {
  const other = name => c.pair && !starts(words(name), words(c.name)) && starts(words(name), words(c.pair));
  return (isNear(l.to, c, r) && !other(l.target)) || (isNear(l.start, c, r) && !other(l.from));
}

/** Every name a player may type: English, other common names, and names from local guides. */
export const allNames = c => [c.name, ...c.aliases, ...Object.values(c.regional || {}).flat()];

export function findCallouts(callouts, q) {
  const n = words(q);
  if (!n.length) return callouts;
  return callouts.filter(c => allNames(c).some(t => starts(words(t), n)));
}

const TYPE_WORDS = { smoke: 'smoke смок дим дым', molotov: 'molotov molly incendiary fire молотов моло', flash: 'flash flashbang флешка флеш', he: 'he grenade nade хае граната' };

/** Search by position name. A community name such as "Truck" finds lineups near that callout too. */
export function searchLineups(lineups, callouts, q) {
  const n = words(q);
  if (!n.length) return lineups;
  const spots = findCallouts(callouts, q);
  return lineups.filter(l =>
    starts(words(`${l.target} ${l.from} ${TYPE_WORDS[l.type]}`), n) ||
    spots.some(c => touches(l, c, 40)));
}
