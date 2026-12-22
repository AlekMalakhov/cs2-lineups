// Favorites, learned lineups, known callouts and view settings, kept in this browser only.
const KEY = 'cs2lineups.v1';
const subs = new Set();
let data = read();

function read() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    return { fav: new Set(d.fav || []), learned: new Set(d.learned || []), known: new Set(d.known || []), prefs: d.prefs || {} };
  } catch { return { fav: new Set(), learned: new Set(), known: new Set(), prefs: {} }; }
}

export const has = (kind, id) => data[kind].has(id);

export function toggle(kind, id) {
  data = read(); // another tab may have saved since
  return set(kind, id, !data[kind].has(id));
}

export function set(kind, id, on) {
  data = read();
  on ? data[kind].add(id) : data[kind].delete(id);
  const saved = write();
  subs.forEach(f => f());
  return { on, saved };
}

export const pref = k => data.prefs[k];
export function setPref(k, v) { data = read(); data.prefs[k] = v; write(); }

function write() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ fav: [...data.fav], learned: [...data.learned], known: [...data.known], prefs: data.prefs }));
    return true;
  } catch { return false; }
}

export const onChange = f => subs.add(f);

addEventListener('storage', e => {
  if (e.key === KEY || e.key === null) { data = read(); subs.forEach(f => f()); }
});
