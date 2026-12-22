import { loadMaps, loadMap, isStale, isNear, findCallouts, searchLineups } from './data.js';
import * as store from './store.js';
import { Radar } from './map.js';
import { icon } from './icons.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const TYPES = { smoke: 'Smoke', molotov: 'Molotov', flash: 'Flash', he: 'HE' };
const SIDES = { t: 'T side', ct: 'CT side', both: 'Either side' };
const REPO = 'https://github.com/AlekMalakhov/cs2-lineups';
const FILTERS = ['type', 'side', 'area', 'kind', 'show', 'q', 'at', 'old'];

let site, radar, S = {}, M = null, picked = null, level = 'upper', listScroll = 0, routeNo = 0;
const all = {}; // map id -> { lineups, callouts }

/* ---------- routing ---------- */
function parse() {
  const [path, qs = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [map = '', mode = 'lineups', ...rest] = path.split('/').map(p => { try { return decodeURIComponent(p); } catch { return p; } });
  const q = new URLSearchParams(qs), f = {};
  FILTERS.forEach(k => { f[k] = q.get(k) || ''; });
  return { map, mode, id: rest.join('/'), f };
}
function href(map, mode = 'lineups', id = '', f = {}) {
  const q = new URLSearchParams();
  FILTERS.forEach(k => f[k] && q.set(k, f[k]));
  const s = q.toString();
  return `#/${map}/${mode}${id ? '/' + encodeURIComponent(id) : ''}${s ? '?' + s : ''}`;
}

async function route() {
  const no = ++routeNo, prev = S, next = parse();
  if (next.map === 'about') { S = next; return renderAbout(); }
  const map = site.maps.find(m => m.id === next.map);
  if (!map || !['lineups', 'callouts'].includes(next.mode)) {
    if (next.map) toast('That page does not exist. Opened Mirage instead.');
    return location.replace(href(map ? map.id : 'mirage'));
  }
  if (prev.map === next.map && prev.mode === 'lineups' && !prev.id && next.id) listScroll = scroller().scrollTop;
  if (prev.map !== next.map) { level = 'upper'; listScroll = 0; }
  if (!next.id || prev.map !== next.map || prev.mode !== next.mode) picked = prev.id && next.map === prev.map && next.mode === 'lineups' ? picked : null;
  S = next;
  document.documentElement.style.setProperty('--accent', map.accent);
  try { all[map.id] = await loadMap(map.id); } catch {
    if (no === routeNo) $('#panel').innerHTML = '<p class="empty">The data for this map did not load. Check your connection, then <button onclick="location.reload()">reload the page</button></p>';
    return;
  }
  if (no !== routeNo) return;
  M = { ...map, ...all[map.id] };
  $('#stage').hidden = false; $('#app').classList.remove('wide');
  renderNav(); render();
  const back = prev.id && !S.id && prev.map === S.map && S.mode === 'lineups';
  scroller().scrollTop = back ? listScroll : (matchMedia('(max-width:860px)').matches && prev.map === S.map && !S.id ? scroller().scrollTop : 0);
  if (S.mode === 'lineups' && S.id !== prev.id && prev.map) $('#panel').focus({ preventScroll: true });
}
const scroller = () => matchMedia('(max-width:860px)').matches ? document.scrollingElement : $('#panel');

/* ---------- shared pieces ---------- */
const live = ls => ls.filter(l => !isStale(l));
function progress(id) {
  const ls = all[id] ? live(all[id].lineups) : [];
  return { total: ls.length, done: ls.filter(l => store.has('learned', l.id)).length };
}
function renderNav() {
  $('#maps').innerHTML = site.maps.map(m => {
    const p = progress(m.id), now = S.map === m.id;
    return `<a href="${href(m.id, S.mode === 'callouts' ? 'callouts' : 'lineups')}" ${now ? 'aria-current="page"' : ''} style="--c:${m.accent};--p:${p.total ? p.done / p.total * 100 : 0}%">${esc(m.name)}<small>${p.total ? `${p.done}/${p.total}` : ' '}</small><i></i></a>`;
  }).join('');
  if (navFor !== S.map) { navFor = S.map; const a = $('#maps [aria-current]'); if (a) $('#maps').scrollLeft = a.offsetLeft - ($('#maps').clientWidth - a.offsetWidth) / 2; }
}
let navFor = '';

function render() {
  $('#app').classList.toggle('open', S.mode === 'lineups' && !!S.id);
  $('#modes').innerHTML = [['callouts', 'Callouts'], ['lineups', 'Lineups']].map(([k, n]) => `<a href="${href(M.id, k)}" ${S.mode === k ? 'aria-current="page"' : ''}>${n}</a>`).join('');
  if (S.mode === 'callouts') renderCallouts();
  else if (S.id) renderDetail();
  else renderList();
}
function renderLevels() {
  const el = $('#levels'); el.hidden = !M.radar.lower;
  el.innerHTML = ['upper', 'lower'].map(l => `<button data-level="${l}" aria-pressed="${l === level}">${l === 'upper' ? 'Upper' : 'Lower'}</button>`).join('');
}
function paint(scene, hint = '') { renderLevels(); radar.setMap(M, level); radar.show({ level, ...scene }); $('#hint').textContent = hint; $('#hint').classList.toggle('key', hint.includes(' level')); }

let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('show'), 2600); }
async function copy(text, ok) {
  try { await navigator.clipboard.writeText(text); toast(ok); } catch { prompt('Copy this:', text); }
}

/* ---------- lineup list ---------- */
function filtered() {
  const f = S.f;
  let ls = f.old ? M.lineups : live(M.lineups);
  if (f.type) ls = ls.filter(l => f.type.split(',').includes(l.type));
  if (f.side) ls = ls.filter(l => l.side === f.side || l.side === 'both');
  if (f.area) ls = ls.filter(l => l.area === f.area);
  if (f.kind) ls = ls.filter(l => (f.kind === 'pro') === (l.kind === 'pro-reconstruction'));
  if (f.show === 'todo') ls = ls.filter(l => !store.has('learned', l.id));
  if (f.show === 'learned') ls = ls.filter(l => store.has('learned', l.id));
  if (f.show === 'fav') ls = ls.filter(l => store.has('fav', l.id));
  const c = f.at && M.callouts.find(x => x.id === f.at);
  if (c) ls = ls.filter(l => isNear(l.to, c) || isNear(l.start, c));
  if (f.q) ls = searchLineups(ls, M.callouts, f.q);
  const area = a => M.areas.indexOf(a);
  return [...ls].sort((a, b) => area(a.area) - area(b.area) || a.target.localeCompare(b.target) || Object.keys(TYPES).indexOf(a.type) - Object.keys(TYPES).indexOf(b.type) || a.from.localeCompare(b.from));
}
const chip = (k, v, label, cls = '', ic = '') => {
  const on = k === 'type' ? S.f.type.split(',').includes(v) : S.f[k] === v;
  return `<button class="chip ${cls}" data-f="${k}" data-v="${esc(v)}" aria-pressed="${on}">${ic ? icon(ic) : ''}${esc(label)}</button>`;
};
const chips = () => `
  <div class="row scroll" role="group" aria-label="Grenade type">${Object.entries(TYPES).map(([k, n]) => chip('type', k, n, k, k)).join('')}</div>
  <div class="row scroll" role="group" aria-label="Side and area">${chip('side', 't', 'T side', 'sidet')}${chip('side', 'ct', 'CT side', 'sidect')}<span class="gap"></span>${M.areas.map(a => chip('area', a, a)).join('')}</div>
  <div class="row scroll" role="group" aria-label="Progress and source">${chip('show', 'todo', 'To learn')}${chip('show', 'learned', 'Learned')}${chip('show', 'fav', 'Favorites')}<span class="gap"></span>${chip('kind', 'guide', 'Tutorials')}${chip('kind', 'pro', 'Pro throws')}</div>`;

function renderList() {
  document.title = `${M.name} lineups | Lineup Room`;
  $('#panel').innerHTML = `<div class="head"><h1>${esc(M.name)}</h1><p id="prog"></p></div><div class="meter"><b id="bar"></b></div>
    <div class="filters"><label class="search">${icon('search')}<input id="q" type="search" placeholder="Search a position, for example ${esc(M.callouts.find(c => c.major && c.aliases.length)?.name || 'CT')}" aria-label="Search a position" autocomplete="off" value="${esc(S.f.q)}"></label><div id="chips" style="display:contents"></div></div><div id="results"></div>`;
  updateList();
}
function updateList() {
  const p = progress(M.id);
  $('#prog').textContent = `${p.done} of ${p.total} learned`;
  $('#bar').style.width = `${p.total ? p.done / p.total * 100 : 0}%`;
  const foc = document.activeElement?.dataset?.f, fv = document.activeElement?.dataset?.v;
  const rows = [...document.querySelectorAll('#chips .row')].map(r => r.scrollLeft);
  $('#chips').innerHTML = chips();
  document.querySelectorAll('#chips .row').forEach((r, i) => { r.scrollLeft = rows[i] || 0; });
  if (foc) $(`#chips [data-f="${foc}"][data-v="${CSS.escape(fv)}"]`)?.focus({ preventScroll: true });

  const base = filtered();
  if (picked && !base.some(l => picked.has(l.id))) picked = null;
  const ls = picked ? base.filter(l => picked.has(l.id)) : base;
  const at = S.f.at && M.callouts.find(c => c.id === S.f.at);
  const stale = M.lineups.filter(isStale).length;
  const any = FILTERS.some(k => k !== 'old' && S.f[k]) || picked;
  const count = `${ls.length} ${ls.length === 1 ? 'lineup' : 'lineups'}`;
  const where = picked ? 'at this spot' : at ? `at or from ${at.name}` : '';
  $('#results').innerHTML =
    (any ? `<div class="picked"><span aria-live="polite">${count} ${esc(where)}</span><button data-act="${picked ? 'unpick' : 'clear'}">${picked ? 'Show all spots' : 'Clear filters'}</button></div>` : '') +
    (ls.length ? `<ul class="list">${ls.map(row).join('')}</ul>` : `<div class="empty"><p>${S.f.show === 'fav' && !S.f.q ? 'No favorites here yet. Use the star on a lineup to save it.' : S.f.show === 'learned' && !S.f.q ? 'Nothing marked as learned here yet.' : 'No checked lineup fits these filters.'}</p><button data-act="clear">Clear filters</button></div>`) +
    (stale ? `<p class="note">${S.f.old ? `${stale} lineups that may be outdated are included and marked.` : `${stale} more ${stale === 1 ? 'lineup is' : 'lineups are'} hidden because a map update may have changed the spot.`}<br><button data-act="old">${S.f.old ? 'Hide them' : 'Show them anyway'}</button></p>` : '');
  const hidden = base.filter(l => l.to.level !== level).length;
  paint({ lineups: base, picked, callouts: M.callouts, quiet: true, ring: at && at.level === level ? at : null },
    hidden ? `${hidden} land on the ${level === 'upper' ? 'lower' : 'upper'} level` : 'Select a landing spot to see its throws');
}
function row(l) {
  const f = store.has('fav', l.id), d = store.has('learned', l.id);
  return `<li class="item ${d ? 'learned' : ''}" data-id="${l.id}"><a href="${href(M.id, 'lineups', l.id, S.f)}">
    <span class="thumb ${l.type}"><img src="${esc(l.video.poster)}" alt="" loading="lazy" decoding="async">${icon(l.type)}</span>
    <span><h3>${esc(l.target)} <span>from ${esc(l.from)}</span></h3><p class="${l.type}"><b>${TYPES[l.type]}</b>, ${SIDES[l.side]}, ${l.kind === 'tutorial' ? 'tutorial' : 'pro throw'}${isStale(l) ? ', may be outdated' : ''}</p></span></a>
    <span class="acts"><button class="ic fav" data-tog="fav" aria-pressed="${f}" aria-label="Favorite: ${esc(l.target)} from ${esc(l.from)}">${icon('star')}</button><button class="ic done" data-tog="learned" aria-pressed="${d}" aria-label="Learned: ${esc(l.target)} from ${esc(l.from)}">${icon('check')}</button></span></li>`;
}

/* ---------- lineup detail ---------- */
const day = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
function renderDetail() {
  const l = M.lineups.find(x => x.id === S.id);
  if (!l) {
    $('#app').classList.remove('open'); paint({ callouts: M.callouts, quiet: true });
    $('#panel').innerHTML = `<div class="empty"><p>This lineup is no longer in the library. It may have been removed after a map update.</p><a href="${href(M.id)}">See all ${esc(M.name)} lineups</a></div>`;
    return;
  }
  const name = `${l.target} from ${l.from}`, tut = l.kind === 'tutorial', v = l.video, c = l.chapters;
  document.title = `${TYPES[l.type]}: ${name}, ${M.name} | Lineup Room`;
  const list = filtered(), i = list.findIndex(x => x.id === l.id), prev = list[i - 1], next = i >= 0 ? list[i + 1] : list[0];
  const V = l.verification, g = V.inGame.status;
  const inGame = { 'not-tested': ['none', 'Not tested.', 'none'], 'third-party-replay': ['part', 'Replayed by others.', 'part'], 'seen-in-pro-matches': ['part', 'Seen in pro matches.', 'part'] }[g];
  const checkRow = (cls, ic, t, b, txt) => `<div class="${cls}">${icon(ic)}<dt>${t}</dt><dd><b>${esc(b)}</b> ${esc(txt)}</dd></div>`;
  $('#panel').innerHTML = `
  <div class="dbar"><a class="back" href="${href(M.id, 'lineups', '', S.f)}">${icon('back')}${esc(M.name)} lineups</a><button class="btn" style="min-height:40px" data-act="share">${icon('link')}Copy link</button></div>
  <div class="player"><video id="vid" controls playsinline preload="metadata" poster="${esc(v.poster)}" aria-label="${esc(name)}">${v.mp4 ? `<source src="${esc(v.mp4)}" type="video/mp4">` : ''}${v.webm ? `<source src="${esc(v.webm)}" type="video/webm">` : ''}</video></div>
  <div class="vbar"><button class="chip main" data-act="replay">${icon('replay')}Replay</button>${c ? [['start', 'Position'], ['aim', 'Aim'], ['throw', 'Throw'], ['result', 'Result']].filter(([k]) => c[k] != null).map(([k, n]) => `<button class="chip" data-seek="${c[k]}">${n}</button>`).join('') : ''}<button class="chip" data-act="slow" aria-pressed="false">Half speed</button></div>
  <div class="detail">
    <p class="kind ${l.type}"><b>${TYPES[l.type]}</b>, ${SIDES[l.side]}, ${tut ? 'gameplay tutorial' : 'automated recording of a pro match throw'}</p>
    <h1>${esc(l.target)} <span>from ${esc(l.from)}</span></h1>
    <p class="why">${esc(l.purpose)}</p>
    ${isStale(l) ? `<p class="alert">This one may be outdated. ${esc(l.currency.note)}</p>` : ''}
    <div class="big"><button class="btn done" data-tog="learned" aria-pressed="${store.has('learned', l.id)}">${icon('check')}<span>${store.has('learned', l.id) ? 'Learned' : 'Mark as learned'}</span></button><button class="btn fav" data-tog="fav" aria-pressed="${store.has('fav', l.id)}">${icon('star')}<span>${store.has('fav', l.id) ? 'Favorite' : 'Add to favorites'}</span></button></div>
    <h2>How to throw it</h2>
    <ol class="steps">${[l.prepare && ['First', l.prepare], ['Stand', l.startText], ['Aim', l.aimText], ['Throw', l.throwText]].filter(Boolean).map(([k, t]) => `<li><b>${k}</b><span>${esc(t)}</span></li>`).join('')}</ol>
    <dl class="facts"><dt>Technique</dt><dd>${esc(l.technique)}</dd><dt>Movement</dt><dd>${esc(l.movement)}</dd>${l.airTime ? `<dt>Time to land</dt><dd>${l.airTime} s</dd>` : ''}</dl>
    ${v.aimImage ? `<figure class="aimimg"><img src="${esc(v.aimImage)}" alt="Aiming point for ${esc(name)}" loading="lazy"><figcaption>Aiming point</figcaption></figure>` : ''}
    ${l.setpos ? `<h2>Practice it on your own server</h2><p>Turn on cheats (sv_cheats 1), then paste this in the console to stand and aim exactly there.</p><div class="cmd"><code>${esc(l.setpos)}</code><button class="btn" data-act="setpos">Copy</button></div>` : ''}
    <h2>What was checked</h2>
    <dl class="checks">
      ${checkRow('', 'check', 'Source', 'Checked.', `The original page was opened on ${day(V.source.date)}.`)}
      ${checkRow('', 'check', 'Video', 'Checked.', V.video.method)}
      ${checkRow(inGame[0], inGame[2], 'In game', inGame[1], V.inGame.note.replace(/^Not tested\.?\s*/, ''))}
      ${checkRow({ current: '', 'no-change-found': 'part', recheck: 'part' }[l.currency.status], l.currency.status === 'current' ? 'check' : 'part', 'Map version', { current: 'Looks current.', 'no-change-found': 'No change found.', recheck: 'May be outdated.' }[l.currency.status], l.currency.note)}
    </dl>
    ${l.proUse.length ? `<h2>Use in pro matches</h2>${l.proUse.map(p => `<p>${esc(p.text)} <a href="${esc(p.url)}" target="_blank" rel="noopener">See it there</a></p>`).join('')}` : ''}
    <h2>Source</h2>
    <p class="src"><a href="${esc(l.source.url)}" target="_blank" rel="noopener">${esc(l.source.name)}: ${esc(name)}</a><br>${esc(l.source.dateLabel)} ${l.source.published ? day(l.source.published) : 'on an unknown date'}${l.source.updated && l.source.updated !== l.source.published ? `, updated ${day(l.source.updated)}` : ''}. The video plays from their server.</p>
    <nav class="pager" aria-label="Other lineups">${prev ? `<a href="${href(M.id, 'lineups', prev.id, S.f)}"><small>Previous</small>${esc(prev.target)} from ${esc(prev.from)}</a>` : '<span></span>'}${next ? `<a style="text-align:right" href="${href(M.id, 'lineups', next.id, S.f)}"><small>Next</small>${esc(next.target)} from ${esc(next.from)}</a>` : ''}</nav>
  </div>`;
  const vid = $('#vid'), last = vid.querySelector('source:last-of-type');
  const fail = () => { if (!vid.parentNode.querySelector('.fail')) vid.insertAdjacentHTML('afterend', `<div class="fail"><p>The video did not load.</p><a href="${esc(l.source.url)}" target="_blank" rel="noopener">Watch it on ${esc(l.source.name)}</a></div>`); };
  last?.addEventListener('error', fail);
  level = l.to.level; showPath(l);
}
function showPath(l) {
  const other = l.start.level !== l.to.level;
  paint({ path: { from: l.start, to: l.to, type: l.type }, callouts: M.callouts, quiet: true }, other ? `Thrown from the ${l.start.level} level, lands on the ${l.to.level} level` : '');
}

/* ---------- callouts ---------- */
function renderCallouts() {
  document.title = `${M.name} callouts | Lineup Room`;
  const c = M.callouts.find(x => x.id === S.id);
  if (c) level = c.level;
  if (!$('#co-list') || $('#co-list').dataset.map !== M.id) {
    $('#panel').innerHTML = `<div class="head"><h1>${esc(M.name)} callouts</h1><p>${M.callouts.length} positions</p></div>
      <div class="filters" style="margin-top:4px"><label class="search">${icon('search')}<input id="cq" type="search" placeholder="Search a callout or another name" aria-label="Search a callout" autocomplete="off" value="${esc(S.f.q)}"></label></div><div id="co-card" aria-live="polite"></div><div id="co-list" data-map="${M.id}"></div>`;
  }
  updateCallouts();
}
function updateCallouts() {
  const c = M.callouts.find(x => x.id === S.id), found = findCallouts(M.callouts, S.f.q);
  if (c) {
    const near = live(M.lineups).filter(l => isNear(l.to, c) || isNear(l.start, c)).length;
    $('#co-card').innerHTML = `<div class="cocard"><h2>${esc(c.name)}</h2><p>${c.aliases.length ? `Also called ${esc(c.aliases.join(', '))}` : 'No other common name'}</p>${near ? `<div class="big"><a class="btn" style="text-decoration:none" href="${href(M.id, 'lineups', '', { at: c.id })}">${near} ${near === 1 ? 'lineup' : 'lineups'} at or from here</a></div>` : ''}</div>`;
  } else $('#co-card').innerHTML = '';
  const areas = [...new Set([...M.areas, ...M.callouts.map(x => x.area)])];
  $('#co-list').innerHTML = found.length ? areas.map(a => {
    const cs = found.filter(x => x.area === a).sort((x, y) => y.major - x.major || x.name.localeCompare(y.name));
    return cs.length ? `<section class="cgroup"><h2>${esc(a)}</h2>${cs.map(x => `<button class="co ${x.id === S.id ? 'on' : ''}" data-co="${esc(x.id)}"><b>${esc(x.name)}</b><span>${esc(x.aliases.join(', '))}</span></button>`).join('')}</section>` : '';
  }).join('') + '<p class="note"></p>' : '<div class="empty"><p>No callout with that name on this map.</p></div>';
  if (S.f.q && found.length && !found.some(x => x.level === level)) level = found[0].level;
  paint({ callouts: S.f.q ? found : M.callouts, active: S.id }, radar.zoom > 1.2 ? '' : 'Zoom in to see the smaller positions');
}

/* ---------- about ---------- */
async function renderAbout() {
  document.title = 'How it was checked | Lineup Room';
  $('#stage').hidden = true; $('#app').classList.add('wide'); $('#app').classList.remove('open'); renderNav();
  const no = routeNo; $('#panel').innerHTML = '<p class="loading">Loading…</p>';
  try { await loadAll(); } catch { $('#panel').innerHTML = '<p class="empty">The data did not load. Reload the page to try again.</p>'; return; }
  if (no !== routeNo) return;
  const rows = site.maps.map(m => { const L = all[m.id].lineups, V = live(L), n = f => V.filter(f).length; return [m.name, all[m.id].callouts.length, n(l => l.type === 'smoke'), n(l => l.type === 'molotov'), n(l => l.type === 'flash'), n(l => l.type === 'he'), V.length, L.length - V.length]; });
  const sum = rows[0].map((_, i) => i ? rows.reduce((a, r) => a + r[i], 0) : 'All maps');
  const every = Object.values(all).flatMap(d => d.lineups), count = f => every.filter(f).length;
  $('#panel').innerHTML = `<article class="doc"><h1>How it was checked</h1>
  <p>Lineup Room covers the seven Active Duty maps of ${esc(site.season)}. The content was last checked on ${day(site.updated)}.</p>
  <div class="tbl"><table><thead><tr>${['Map', 'Callouts', 'Smokes', 'Molotovs', 'Flashes', 'HE', 'Shown', 'Hidden'].map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${[...rows, sum].map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <h2>Three separate checks</h2><ul>
  <li><b>Source.</b> The original page or listing was opened and its details were read.</li>
  <li><b>Video.</b> Frames of the start, the aim, the throw and the result were compared with the map, the grenade and the two positions. The clips were sampled, not watched in full.</li>
  <li><b>In game.</b> Nobody threw these lineups in the game for this site. ${count(l => l.verification.inGame.status === 'seen-in-pro-matches')} match throws seen in recent pro matches, ${count(l => l.verification.inGame.status === 'third-party-replay')} were replayed in the game engine by another project, and ${count(l => l.verification.inGame.status === 'not-tested')} have no in-game check.</li></ul>
  <h2>Two kinds of video</h2><ul>
  <li><b>Tutorials</b> (${count(l => l.kind === 'tutorial')}) come from CSNADES.gg. A person shows the position, the aim and the throw.</li>
  <li><b>Pro throws</b> (${count(l => l.kind !== 'tutorial')}) come from Smokes.fyi. They are automated recordings of throws from professional match demos, so nobody explains the aim. The text here was written after looking at each clip.</li></ul>
  <h2>What may be wrong</h2><ul>
  <li>${sum[7]} lineups are hidden because a map update changed that area after the video was published. You can show them under each list.</li>
  <li>Throw counts belong to the site named next to them. They were not counted again.</li>
  <li>The map pool may change after Premier Season 5 ends in January 2027.</li>
  <li>Callout names differ between teams. The other common names are listed with each position.</li></ul>
  <p><a href="${REPO}/blob/main/docs/QA-REPORT.md">Read the full QA report</a></p>
  <h2>Map pool sources</h2><ul>${site.poolSource.map(u => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(new URL(u).hostname.replace('www.', ''))}</a></li>`).join('')}</ul>
  <h2>Credits</h2><p>Videos and still images belong to <a href="https://csnades.gg">CSNADES.gg</a> and <a href="https://www.smokes.fyi">Smokes.fyi</a> and play from their servers. Radar images are from Counter-Strike 2 by Valve. This is a free fan project and is not connected to Valve.</p>
  <p>Favorites and progress are saved only in this browser.</p></article>`;
  $('#app').scrollTop = 0; scrollTo(0, 0);
}

/* ---------- events ---------- */
function setFilter(patch) {
  Object.assign(S.f, patch); picked = null;
  history.replaceState(null, '', href(M.id, S.mode, S.id, S.f));
  S.mode === 'callouts' ? updateCallouts() : updateList();
}
const lineupNow = () => M.lineups.find(l => l.id === S.id);
function onPanelClick(e) {
  const t = e.target.closest('button'); if (!t || !M) return;
  const d = t.dataset, vid = $('#vid');
  if (d.f) {
    if (d.f === 'type') { const s = new Set(S.f.type.split(',').filter(Boolean)); s.has(d.v) ? s.delete(d.v) : s.add(d.v); setFilter({ type: [...s].join(',') }); }
    else setFilter({ [d.f]: S.f[d.f] === d.v ? '' : d.v });
  } else if (d.tog) {
    const id = t.closest('[data-id]')?.dataset.id || S.id, r = store.toggle(d.tog, id);
    toast(!r.saved ? 'This browser blocks saving, so it lasts only until you close the page.' : d.tog === 'fav' ? (r.on ? 'Added to favorites' : 'Removed from favorites') : r.on ? 'Marked as learned' : 'Marked as not learned');
  } else if (d.co) location.hash = href(M.id, 'callouts', d.co === S.id ? '' : d.co, S.f);
  else if (d.seek != null) { vid.currentTime = +d.seek; vid.play().catch(() => {}); }
  else if (d.act === 'replay') { vid.currentTime = 0; vid.play().catch(() => {}); }
  else if (d.act === 'slow') { const on = vid.playbackRate === 1; vid.playbackRate = on ? .5 : 1; vid.defaultPlaybackRate = vid.playbackRate; t.setAttribute('aria-pressed', on); }
  else if (d.act === 'share') copy(location.href.split('#')[0] + href(M.id, 'lineups', S.id), 'Link copied');
  else if (d.act === 'setpos') copy(lineupNow().setpos, 'Command copied');
  else if (d.act === 'unpick') { picked = null; updateList(); }
  else if (d.act === 'clear') { const old = S.f.old; setFilter({ ...Object.fromEntries(FILTERS.map(k => [k, ''])), old }); $('#q').value = ''; }
  else if (d.act === 'old') setFilter({ old: S.f.old ? '' : '1' });
}
function onMapPick(ids) {
  if (S.mode === 'callouts') { location.hash = href(M.id, 'callouts', ids === S.id ? '' : ids, S.f); return; }
  const list = ids.split(' ');
  if (list.length === 1) { location.hash = href(M.id, 'lineups', list[0], S.f); return; }
  const same = picked && list.every(i => picked.has(i)) && picked.size === list.length;
  picked = same ? null : new Set(list); updateList();
  if (picked && matchMedia('(max-width:860px)').matches) $('#results').scrollIntoView({ block: 'start', behavior: 'smooth' });
  else if (picked) $('#panel').scrollTop = 0;
}
function onStore() {
  renderNav();
  if (!M || S.map === 'about') return;
  if (S.mode === 'lineups' && !S.id) updateList();
  else if (S.mode === 'lineups') document.querySelectorAll('.detail [data-tog]').forEach(b => {
    const on = store.has(b.dataset.tog, S.id); b.setAttribute('aria-pressed', on);
    b.querySelector('span').textContent = b.dataset.tog === 'fav' ? (on ? 'Favorite' : 'Add to favorites') : on ? 'Learned' : 'Mark as learned';
  });
}
const loadAll = () => Promise.all(site.maps.map(async m => { all[m.id] = await loadMap(m.id); }));

async function start() {
  try { site = await loadMaps(); } catch { $('#panel').innerHTML = '<p class="empty">The map list did not load. Reload the page to try again.</p>'; return; }
  radar = new Radar($('#map'), $('#viewport'), onMapPick);
  $('#panel').addEventListener('click', onPanelClick);
  // A missing picture should leave the plain tile, not the browser's broken image mark.
  $('#panel').addEventListener('error', e => { if (e.target.matches?.('.thumb img')) e.target.remove(); else if (e.target.matches?.('.aimimg img')) e.target.closest('figure').remove(); }, true);
  $('#panel').addEventListener('input', e => { if (e.target.matches('#q,#cq')) setFilter({ q: e.target.value }); });
  $('#levels').addEventListener('click', e => {
    const b = e.target.closest('[data-level]'); if (!b) return; level = b.dataset.level;
    if (S.mode === 'callouts') { if (S.id) { S.id = ''; history.replaceState(null, '', href(M.id, 'callouts', '', S.f)); } updateCallouts(); }
    else S.id ? showPath(lineupNow()) : updateList();
  });
  const mid = () => [$('#viewport').clientWidth / 2, $('#viewport').clientHeight / 2];
  $('#zin').onclick = () => radar.zoomAt(1.5, ...mid());
  $('#zout').onclick = () => radar.zoomAt(1 / 1.5, ...mid());
  $('#zfit').onclick = () => radar.reset();
  store.onChange(onStore);
  addEventListener('hashchange', route);
  await route();
  loadAll().then(renderNav).catch(() => {});
}
start();
