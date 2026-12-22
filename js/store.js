// Favorites and learned lineups, kept in this browser only.
const KEY = 'cs2lineups.v1';
const subs = new Set();
let data = read();

function read() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    return { fav: new Set(d.fav || []), learned: new Set(d.learned || []) };
  } catch { return { fav: new Set(), learned: new Set() }; }
}

export const has = (kind, id) => data[kind].has(id);

export function toggle(kind, id) {
  data = read(); // another tab may have saved since
  const on = !data[kind].has(id);
  on ? data[kind].add(id) : data[kind].delete(id);
  let saved = true;
  try {
    localStorage.setItem(KEY, JSON.stringify({ fav: [...data.fav], learned: [...data.learned] }));
  } catch { saved = false; }
  subs.forEach(f => f());
  return { on, saved };
}

export const onChange = f => subs.add(f);

addEventListener('storage', e => {
  if (e.key === KEY || e.key === null) { data = read(); subs.forEach(f => f()); }
});
