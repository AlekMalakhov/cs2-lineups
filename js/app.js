import { loadText, loadMaps, loadMap, loadExecutes, loadTeams, isStale, touches, findCallouts, searchLineups } from './data.js';
import * as store from './store.js';
import { Radar } from './map.js';
import { icon } from './icons.js';
import { t, num, pick, setLang, current, locale, LANGS } from './i18n.js';
import { quizView, quizClick, quizPick } from './quiz.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const TYPES = { smoke: 'Smoke', molotov: 'Molotov', flash: 'Flash', he: 'HE' };
const SIDES = { t: 'T side', ct: 'CT side', both: 'Either side' };
const REPO = 'https://github.com/AlekMalakhov/cs2-lineups';
const LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const MODES = { callouts: 'Callouts', lineups: 'Lineups', executes: 'Executes', quiz: 'Quiz' };
// kind: empty shows tutorials only, "pro" shows pro throws, "all" shows both.
const FILTERS = ['type', 'side', 'area', 'level', 'kind', 'show', 'q', 'at', 'old', 'exec'];

let moreFilters = false;
let site, executes = [], teams = { tactics: [] }, radar, S = {}, M = null, picked = null, level = 'upper', listScroll = 0, routeNo = 0;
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
  if (!map || !MODES[next.mode]) {
    if (next.map) toast(t('That page does not exist. Opened Mirage instead.'));
    return location.replace(href(map ? map.id : 'mirage'));
  }
  if (prev.map === next.map && prev.mode === 'lineups' && !prev.id && next.id) listScroll = scroller().scrollTop;
  if (prev.map !== next.map) { level = 'upper'; listScroll = 0; }
  if (!next.id || prev.map !== next.map || prev.mode !== next.mode) picked = prev.id && next.map === prev.map && next.mode === 'lineups' ? picked : null;
  S = next;
  document.documentElement.style.setProperty('--accent', map.accent);
  try { all[map.id] = await loadMap(map.id); } catch {
    if (no === routeNo) $('#panel').innerHTML = `<p class="empty">${t('The data for this map did not load. Check your connection.')} <button onclick="location.reload()">${t('Reload the page')}</button></p>`;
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
const narrow = () => matchMedia('(max-width:860px)').matches;
const scroller = () => narrow() ? document.scrollingElement : $('#panel');

/* ---------- shared pieces ---------- */
const live = ls => ls.filter(l => !isStale(l));
function progress(id) {
  const ls = all[id] ? live(all[id].lineups) : [];
  return { total: ls.length, done: ls.filter(l => store.has('learned', l.id)).length };
}
function renderNav() {
  $('#maps').innerHTML = site.maps.map(m => {
    const p = progress(m.id), now = S.map === m.id;
    return `<a href="${href(m.id, MODES[S.mode] ? S.mode : 'lineups')}" ${now ? 'aria-current="page"' : ''} style="--c:${m.accent};--p:${p.total ? p.done / p.total * 100 : 0}%">${esc(m.name)}<small>${p.total ? `${p.done}/${p.total}` : ' '}</small><i></i></a>`;
  }).join('');
  if (navFor !== S.map) { navFor = S.map; const a = $('#maps [aria-current]'); if (a) $('#maps').scrollLeft = a.offsetLeft - ($('#maps').clientWidth - a.offsetWidth) / 2; }
}
let navFor = '';

function render() {
  $('#app').classList.toggle('open', S.mode === 'lineups' && !!S.id);
  $('#app').classList.toggle('big', S.mode === 'lineups' && !!S.id && !!store.pref('big'));
  $('#modes').innerHTML = Object.entries(MODES).map(([k, n]) => `<a href="${href(M.id, k)}" ${S.mode === k ? 'aria-current="page"' : ''}>${t(n)}</a>`).join('');
  if (S.mode === 'callouts') renderCallouts();
  else if (S.mode === 'executes') renderExecutes();
  else if (S.mode === 'quiz') renderQuiz();
  else if (S.id) renderDetail();
  else renderList();
}
function renderLevels() {
  const el = $('#levels'); el.hidden = !M.radar.lower;
  el.innerHTML = ['upper', 'lower'].map(l => `<button data-level="${l}" aria-pressed="${l === level}">${t(l === 'upper' ? 'Upper' : 'Lower')}</button>`).join('');
}
function paint(scene, hint = '', fit = '', key = !!scene.paths) { renderLevels(); radar.setMap(M, level); radar.show({ level, ...scene }, fit); $('#hint').textContent = hint; $('#hint').classList.toggle('key', key); }

let toastTimer;
function toast(text) { const e = $('#toast'); e.textContent = text; e.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('show'), 2600); }
async function copy(text, ok) {
  try { await navigator.clipboard.writeText(text); toast(ok); } catch { prompt(t('Copy this:'), text); }
}

/* ---------- lineup list ---------- */
function filtered(anyKind = false) {
  const f = S.f;
  let ls = f.old ? M.lineups : live(M.lineups);
  if (f.type) ls = ls.filter(l => f.type.split(',').includes(l.type));
  if (f.side) ls = ls.filter(l => l.side === f.side || l.side === 'both');
  if (f.area) ls = ls.filter(l => l.area === f.area);
  if (f.level) ls = ls.filter(l => l.difficulty === f.level);
  if (f.show === 'essential') ls = ls.filter(l => l.essential);
  if (f.show === 'todo') ls = ls.filter(l => !store.has('learned', l.id));
  if (f.show === 'learned') ls = ls.filter(l => store.has('learned', l.id));
  if (f.show === 'fav') ls = ls.filter(l => store.has('fav', l.id));
  const c = f.at && M.callouts.find(x => x.id === f.at);
  if (c) ls = ls.filter(l => touches(l, c));
  if (f.q) ls = searchLineups(ls, M.callouts, f.q);
  if (!anyKind && f.kind !== 'all') ls = ls.filter(l => (f.kind === 'pro') === (l.kind === 'pro-reconstruction'));
  const area = a => M.areas.indexOf(a);
  return [...ls].sort((a, b) => area(a.area) - area(b.area) || a.target.localeCompare(b.target) || Object.keys(TYPES).indexOf(a.type) - Object.keys(TYPES).indexOf(b.type) || a.from.localeCompare(b.from));
}
const chip = (k, v, label, cls = '', ic = '') => {
  const on = k === 'type' ? S.f.type.split(',').includes(v) : S.f[k] === v;
  return `<button class="chip ${cls}" data-f="${k}" data-v="${esc(v)}" aria-pressed="${on}">${ic ? icon(ic) : ''}${esc(t(label))}</button>`;
};
const hiddenOn = () => ['side', 'area', 'level', 'show'].filter(k => S.f[k]).length;
const chips = () => `
  <div class="row scroll" role="group" aria-label="${t('Grenade type')}">${Object.entries(TYPES).map(([k, n]) => chip('type', k, n, k, k)).join('')}</div>
  <div class="row" role="group" aria-label="${t('Video source')}">${[['', 'Tutorials'], ['pro', 'Pro throws'], ['all', 'Both']].map(([k, n]) => chip('kind', k, n)).join('')}<button class="chip phone-only" data-act="more" aria-expanded="${moreFilters}">${moreFilters ? t('Fewer filters') : `${t('Filters')}${hiddenOn() ? ` (${hiddenOn()})` : ''}`}</button></div>
  <div class="row more ${moreFilters ? 'open' : ''}" role="group" aria-label="${t('Side, area and difficulty')}">${chip('side', 't', 'T side', 'sidet')}${chip('side', 'ct', 'CT side', 'sidect')}<span class="gap"></span>${M.areas.map(a => chip('area', a, a)).join('')}<span class="gap"></span>${Object.entries(LEVELS).map(([k, n]) => chip('level', k, n)).join('')}</div>
  <div class="row more ${moreFilters ? 'open' : ''}" role="group" aria-label="${t('Your list')}">${chip('show', 'essential', 'Essential')}${chip('show', 'todo', 'To learn')}${chip('show', 'learned', 'Learned')}${chip('show', 'fav', 'Favorites')}</div>`;

function renderList() {
  document.title = `${t('{map} lineups', { map: M.name })} | Lineup Room`;
  $('#panel').innerHTML = `<div class="head"><h1>${esc(M.name)}</h1><p id="prog"></p></div><div class="meter"><b id="bar"></b></div>
    <div class="filters"><label class="search">${icon('search')}<input id="q" type="search" placeholder="${esc(t('Search a position, for example {name}', { name: M.callouts.find(c => c.major && c.aliases.length)?.name || 'CT' }))}" aria-label="${t('Search a position')}" autocomplete="off" value="${esc(S.f.q)}"></label><div id="chips" style="display:contents"></div></div><div id="results"></div>`;
  updateList();
}
function updateList() {
  const p = progress(M.id);
  $('#prog').textContent = t('{done} of {total} learned', p);
  $('#bar').style.width = `${p.total ? p.done / p.total * 100 : 0}%`;
  const foc = document.activeElement?.dataset?.f, fv = document.activeElement?.dataset?.v;
  const rows = [...document.querySelectorAll('#chips .row')].map(r => r.scrollLeft);
  $('#chips').innerHTML = chips();
  document.querySelectorAll('#chips .row').forEach((r, i) => { r.scrollLeft = rows[i] || 0; });
  if (foc) $(`#chips [data-f="${foc}"][data-v="${CSS.escape(fv)}"]`)?.focus({ preventScroll: true });

  const base = filtered(), other = S.f.kind === 'all' ? 0 : filtered(true).length - base.length;
  if (picked && !base.some(l => picked.has(l.id))) picked = null;
  const ls = picked ? base.filter(l => picked.has(l.id)) : base;
  const at = S.f.at && M.callouts.find(c => c.id === S.f.at);
  const stale = M.lineups.filter(isStale).length;
  const any = FILTERS.some(k => !['old', 'kind'].includes(k) && S.f[k]) || picked;
  const n = ls.length, count = picked ? t('{n} lineups at this spot', { n }) : at ? t('{n} lineups at or from {name}', { n, name: at.name }) : t('{n} lineups', { n });
  const pro = S.f.kind === 'pro';
  $('#results').innerHTML =
    (any ? `<div class="picked"><span aria-live="polite">${esc(count)}</span><button data-act="${picked ? 'unpick' : 'clear'}">${t(picked ? 'Show all spots' : 'Clear filters')}</button></div>` : '') +
    (S.f.show === 'essential' ? `<p class="note top"><span>${t('The smokes and molotovs behind the A and B executes, plus the throws pros use most on this map.')} <a href="#/about">${t('How they were chosen')}</a></span></p>` : '') +
    (ls.length ? `<ul class="list">${ls.map(row).join('')}</ul>` : `<div class="empty"><p>${t(S.f.show === 'fav' && !S.f.q ? 'No favorites here yet. Use the star on a lineup to save it.' : S.f.show === 'learned' && !S.f.q ? 'Nothing marked as learned here yet.' : S.f.kind === 'all' || !other ? 'No checked lineup fits these filters.' : pro ? 'No pro throw fits these filters.' : 'No tutorial fits these filters.')}</p><button data-act="clear">${t('Clear filters')}</button></div>`) +
    (other && !picked ? `<p class="note">${t(pro ? '{n} tutorials also fit.' : '{n} recorded pro throws also fit.', { n: other })} ${pro ? '' : t('They have no aiming guide.')}<br><button data-act="both">${t('Show both kinds')}</button></p>` : '') +
    (stale ? `<p class="note">${t(S.f.old ? '{n} lineups that may be outdated are included and marked.' : '{n} more lineups are hidden because a map update may have changed the spot.', { n: stale })}<br><button data-act="old">${t(S.f.old ? 'Hide them' : 'Show them anyway')}</button></p>` : '');
  const hidden = base.filter(l => l.to.level !== level).length;
  paint({ lineups: base, picked, callouts: M.callouts, quiet: true, ring: at && at.level === level ? at : null },
    hidden ? t(level === 'upper' ? 'Landing on the lower level: {n}' : 'Landing on the upper level: {n}', { n: hidden }) : t('Select a landing spot to see its throws'), '', !!hidden);
}
const from = l => `<span>${esc(t('from {place}', { place: l.from }))}</span>`;
const fullName = l => t('{target} from {place}', { target: l.target, place: l.from });
function row(l) {
  const f = store.has('fav', l.id), d = store.has('learned', l.id);
  return `<li class="item ${d ? 'learned' : ''}" data-id="${l.id}"><a href="${href(M.id, 'lineups', l.id, S.f)}">
    <span class="thumb ${l.type}"><img src="${esc(l.video.poster)}" alt="" loading="lazy" decoding="async">${icon(l.type)}</span>
    <span><h2>${esc(l.target)} ${from(l)}</h2><p class="${l.type}"><b>${t(TYPES[l.type])}</b>, ${t(SIDES[l.side])}, ${t(LEVELS[l.difficulty]).toLowerCase()}, ${t(l.kind === 'tutorial' ? 'tutorial' : 'pro throw')}${isStale(l) ? `, ${t('may be outdated')}` : ''}</p></span></a>
    <span class="acts"><button class="ic fav" data-tog="fav" aria-pressed="${f}" aria-label="${t('Favorite')}: ${esc(fullName(l))}">${icon('star')}</button><button class="ic done" data-tog="learned" aria-pressed="${d}" aria-label="${t('Learned')}: ${esc(fullName(l))}">${icon('check')}</button></span></li>`;
}

/* ---------- lineup detail ---------- */
const day = d => d ? new Date(d + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s[гр]\.$/, '') : '';
function renderDetail() {
  const l = M.lineups.find(x => x.id === S.id);
  if (!l) {
    $('#app').classList.remove('open'); paint({ callouts: M.callouts, quiet: true });
    $('#panel').innerHTML = `<div class="empty"><p>${t('This lineup is no longer in the library. It may have been removed after a map update.')}</p><a href="${href(M.id)}">${esc(t('All {map} lineups', { map: M.name }))}</a></div>`;
    return;
  }
  const name = fullName(l), tut = l.kind === 'tutorial', v = l.video, c = l.chapters;
  document.title = `${t(TYPES[l.type])}: ${name}, ${M.name} | Lineup Room`;
  let list = filtered();
  if (!list.some(x => x.id === l.id)) list = filtered(true);
  const ex = S.f.exec && [...executes, ...teams.tactics].find(e => e.id === S.f.exec);
  if (ex) list = [...new Set(ex.steps.filter(s => s.lineup).map(s => M.lineups.find(x => x.id === s.lineup)))];
  const i = list.findIndex(x => x.id === l.id), prev = list[i - 1], next = i >= 0 ? list[i + 1] : list[0];
  const V = l.verification, g = V.inGame.status;
  const inGame = { 'not-tested': ['none', 'Not tested.', 'none'], 'third-party-replay': ['part', 'Replayed by others.', 'part'], 'seen-in-pro-matches': ['part', 'Seen in pro matches.', 'part'] }[g];
  const checkRow = (cls, ic, name, b, txt) => `<div class="${cls}">${icon(ic)}<dt>${t(name)}</dt><dd><b>${esc(t(b))}</b> ${esc(txt)}</dd></div>`;
  $('#panel').innerHTML = `
  <div class="dbar"><a class="back" href="${ex ? href(M.id, 'executes', ex.id) : href(M.id, 'lineups', '', S.f)}">${icon('back')}${esc(ex ? (ex.team ? `${ex.team}: ` : '') + t(ex.name) : t('{map} lineups', { map: M.name }))}</a><button class="btn" style="min-height:40px" data-act="share">${icon('link')}${t('Copy link')}</button></div>
  <div class="watch"><div class="player"><video id="vid" controls playsinline preload="metadata" poster="${esc(v.poster)}" aria-label="${esc(name)}">${v.mp4 ? `<source src="${esc(v.mp4)}" type="video/mp4">` : ''}${v.webm ? `<source src="${esc(v.webm)}" type="video/webm">` : ''}</video></div>
  <div class="vbar"><button class="chip main" data-act="replay">${icon('replay')}${t('Replay')}</button>${c ? [['start', 'Position'], ['aim', 'Aim'], ['throw', 'Throw'], ['result', 'Result']].filter(([k]) => c[k] != null).map(([k, n]) => `<button class="chip" data-seek="${c[k]}">${t(n)}</button>`).join('') : ''}<button class="chip" data-act="slow" aria-pressed="false">${t('Half speed')}</button><button class="chip wide-only" data-act="big" aria-pressed="${!!store.pref('big')}">${icon('big')}<span>${t(store.pref('big') ? 'Show the map' : 'Larger video')}</span></button></div></div>
  <div class="detail">
    <p class="kind ${l.type}"><b>${t(TYPES[l.type])}</b>, ${t(SIDES[l.side])}, ${t(tut ? 'gameplay tutorial' : 'automated recording of a pro match throw')}</p>
    <h1>${esc(l.target)} ${from(l)}</h1>
    <p class="why">${esc(t(l.purpose))}</p>
    ${isStale(l) ? `<p class="alert">${t('This one may be outdated.')} ${esc(t(l.currency.note))}</p>` : ''}
    <div class="big"><button class="btn done" data-tog="learned" aria-pressed="${store.has('learned', l.id)}">${icon('check')}<span>${t(store.has('learned', l.id) ? 'Learned' : 'Mark as learned')}</span></button><button class="btn fav" data-tog="fav" aria-pressed="${store.has('fav', l.id)}">${icon('star')}<span>${t(store.has('fav', l.id) ? 'Favorite' : 'Add to favorites')}</span></button></div>
    <h2>${t('How to throw it')}</h2>
    <ol class="steps">${[l.prepare && ['First', l.prepare], ['Stand', l.startText], ['Aim', l.aimText], ['Throw', l.throwText]].filter(Boolean).map(([k, text]) => `<li><b>${t(k)}</b><span>${esc(t(text))}</span></li>`).join('')}</ol>
    <dl class="facts"><dt>${t('Difficulty')}</dt><dd>${t(LEVELS[l.difficulty])}</dd><dt>${t('Technique')}</dt><dd>${esc(t(l.technique))}</dd><dt>${t('Movement')}</dt><dd>${esc(t(l.movement))}</dd>${l.airTime ? `<dt>${t('Time to land')}</dt><dd>${t('{time} s', { time: num(l.airTime) })}</dd>` : ''}</dl>
    ${v.aimImage ? `<figure class="aimimg"><img src="${esc(v.aimImage)}" alt="${t('Aiming point')}: ${esc(name)}" loading="lazy"><figcaption>${t('Aiming point')}</figcaption></figure>` : ''}
    ${l.setpos ? `<h2>${t('Practice it on your own server')}</h2><p>${t('Turn on cheats (sv_cheats 1), then paste this in the console to stand and aim exactly there.')}</p><div class="cmd"><code>${esc(l.setpos)}</code><button class="btn" data-act="setpos">${t('Copy')}</button></div>` : ''}
    <h2>${t('What was checked')}</h2>
    <dl class="checks">
      ${checkRow('', 'check', 'Source', 'Checked.', t('The original page was opened on {date}.', { date: day(V.source.date) }))}
      ${checkRow('', 'check', 'Video', 'Checked.', t(V.video.method))}
      ${checkRow(inGame[0], inGame[2], 'In game', inGame[1], t(g === 'not-tested' ? 'Nobody threw it in the game for this site.' : V.inGame.note))}
      ${checkRow({ current: '', 'no-change-found': 'part', recheck: 'part' }[l.currency.status], l.currency.status === 'current' ? 'check' : 'part', 'Map version', { current: 'Looks current.', 'no-change-found': 'No change found.', recheck: 'May be outdated.' }[l.currency.status], t(l.currency.note))}
    </dl>
    ${l.proUse.length ? `<h2>${t('Use in pro matches')}</h2>${l.proUse.map(p => `<p>${esc(t(p.text))} <a href="${esc(p.url)}" target="_blank" rel="noopener">${t('See it there')}</a></p>`).join('')}` : ''}
    <h2>${t('Source')}</h2>
    <p class="src"><a href="${esc(l.source.url)}" target="_blank" rel="noopener">${esc(l.source.name)}: ${esc(name)}</a><br>${esc(t(l.source.dateLabel))}: ${day(l.source.published)}${l.source.updated && l.source.updated !== l.source.published ? `, ${t('updated')}: ${day(l.source.updated)}` : ''}. ${t('The video plays from their server.')}</p>
    <nav class="pager" aria-label="${t('Other lineups')}">${prev ? `<a href="${href(M.id, 'lineups', prev.id, S.f)}"><small>${t('Previous')}</small>${esc(fullName(prev))}</a>` : '<span></span>'}${next ? `<a style="text-align:right" href="${href(M.id, 'lineups', next.id, S.f)}"><small>${t('Next')}</small>${esc(fullName(next))}</a>` : ''}</nav>
  </div>`;
  const vid = $('#vid'), last = vid.querySelector('source:last-of-type');
  const fail = () => { if (!vid.parentNode.querySelector('.fail')) vid.insertAdjacentHTML('afterend', `<div class="fail"><p>${t('The video did not load.')}</p><a href="${esc(l.source.url)}" target="_blank" rel="noopener">${esc(t('Watch it on {site}', { site: l.source.name }))}</a></div>`); };
  last?.addEventListener('error', fail);
  around = list; level = l.to.level; showPath(l);
}
let around = []; // the lineups that stay on the map next to the open one
const LINE = 'The line only joins the two spots. It is not the real flight path. Select an empty spot on the map to go back.';
function showPath(l) {
  const other = l.start.level !== l.to.level;
  paint({ paths: [{ id: l.id, from: l.start, to: l.to, type: l.type }], lineups: around, callouts: M.callouts, quiet: true }, (other ? `${t(l.to.level === 'lower' ? 'Thrown from the upper level, lands on the lower level.' : 'Thrown from the lower level, lands on the upper level.')} ` : '') + t(LINE), narrow() ? l.id : '');
}

/* ---------- executes ---------- */
function renderExecutes() {
  const team = teams.tactics.find(x => x.map === M.id && x.id === S.id);
  if (team) return renderTactic(team);
  const mine = executes.filter(e => e.map === M.id), pros = teams.tactics.filter(x => x.map === M.id), e = mine.find(x => x.id === S.id);
  document.title = `${e ? `${t(e.name)}, ` : ''}${t('{map} executes', { map: M.name })} | Lineup Room`;
  if (!e) {
    $('#panel').innerHTML = `<div class="head"><h1>${esc(t('{map} executes', { map: M.name }))}</h1></div>
      <h2 class="group">${t('From guides')}</h2>
      <p class="note top">${t('Grenades that work together for a hit on a site.')}</p>
      <ul class="list">${mine.map(x => `<li class="exec"><a href="${href(M.id, 'executes', x.id)}"><h3>${esc(t(x.name))}</h3><p>${esc(t(x.purpose))}</p><p class="mix">${mix(x)}</p></a></li>`).join('')}</ul>
      ${pros.length ? teamList(pros) : ''}`;
    paint({ callouts: M.callouts, quiet: true });
    return;
  }
  const steps = e.steps.map((s, i) => ({ ...s, n: i + 1, l: M.lineups.find(l => l.id === s.lineup) }));
  const smokes = steps.filter(s => s.l.type === 'smoke').length, core = steps.filter(s => s.core).length;
  $('#panel').innerHTML = `<div class="dbar"><a class="back" href="${href(M.id, 'executes')}">${icon('back')}${esc(t('{map} executes', { map: M.name }))}</a><button class="btn" style="min-height:40px" data-act="share">${icon('link')}${t('Copy link')}</button></div>
    <div class="detail"><h1>${esc(t(e.name))}</h1><p class="why">${esc(t(e.purpose))}</p>
    <p class="why">${smokes > 1 ? t('Each player carries one smoke, so you need at least {n} players.', { n: smokes }) : t('One player can throw all of it.')}</p></div>
    <ol class="list">${steps.map(({ n, l, core: c }) => `<li class="item ${store.has('learned', l.id) ? 'learned' : ''}" data-id="${l.id}"><a href="${href(M.id, 'lineups', l.id, { exec: e.id })}">
      <span class="thumb ${l.type}"><img src="${esc(l.video.poster)}" alt="" loading="lazy">${icon(l.type)}</span>
      <span><h2>${n}. ${esc(l.target)} ${from(l)}</h2><p class="${l.type}"><b>${t(TYPES[l.type])}</b>, ${t(c ? 'core' : 'optional')}, ${t(LEVELS[l.difficulty]).toLowerCase()}${l.airTime ? `, ${t('lands after {time} s', { time: num(l.airTime) })}` : ''}${l.kind === 'tutorial' ? '' : `, ${t('pro throw')}`}</p></span></a>
      <span class="acts"><button class="ic done" data-tog="learned" aria-pressed="${store.has('learned', l.id)}" aria-label="${t('Learned')}: ${esc(fullName(l))}">${icon('check')}</button></span></li>`).join('')}</ol>
    <p class="note">${t('The longest smoke comes first, so they can land close together.')}<br><br>${t('The core follows a published guide, matched to lineups in this library:')} <a href="${esc(e.source.url)}" target="_blank" rel="noopener">${esc(e.source.name)}</a>. ${core < steps.length ? t('The optional grenades were added for this site.') : ''} ${esc(e.note ? t(e.note) : '')} ${t('The whole combination was not tested in the game.')}</p>`;
  const levels = new Set(steps.map(s => s.l.to.level)); if (!levels.has(level)) level = [...levels][0];
  paint({ paths: steps.map(({ l, n }) => ({ from: l.start, to: l.to, type: l.type, id: l.id, step: n, label: `${n}. ${fullName(l)}` })), callouts: M.callouts, quiet: true }, t('Lines only join the spots. They are not real flight paths.'), e.id);
}

/* Combinations of the top teams. A step names the throw of the team and links to it. `lineup` is only a similar one from this library. */
const out = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
const rounds = x => t('Rounds: {n}, won: {pct}%', { n: x.rounds, pct: x.winPct });
const FEW = 10;
function teamList(pros) {
  const r = teams.ranking;
  return `<h2 class="group">${t('Top 5 teams')}</h2>
    <p class="note top"><span>${t('What these teams threw together most often in the last 3 months of pro matches.')} ${out(r.url, t('HLTV ranking of {date}', { date: day(r.date) }))}, ${esc(t('numbers from {site}', { site: 'nades.ai' }))}.</span></p>
    <ul class="list">${pros.map(x => `<li class="exec"><a href="${href(M.id, 'executes', x.id)}"><h3>${esc(x.team)}: ${esc(t(x.name))}</h3><p>${t(SIDES[x.side])}. ${esc(rounds(x))}${x.rounds < FEW ? ` (${t('few rounds')})` : ''}</p><p class="mix">${mix(x)}</p></a></li>`).join('')}</ul>`;
}
function renderTactic(x) {
  const steps = x.steps.map((s, i) => ({ ...s, n: i + 1, l: s.lineup && M.lineups.find(l => l.id === s.lineup) }));
  document.title = `${x.team}: ${t(x.name)}, ${M.name} | Lineup Room`;
  $('#panel').innerHTML = `<div class="dbar"><a class="back" href="${href(M.id, 'executes')}">${icon('back')}${esc(t('{map} executes', { map: M.name }))}</a><button class="btn" style="min-height:40px" data-act="share">${icon('link')}${t('Copy link')}</button></div>
    <div class="detail"><p class="kind"><b>${esc(x.team)}</b>, ${t(SIDES[x.side])}</p><h1>${esc(t(x.name))}</h1>
    <p class="why">${esc(rounds(x))}. ${esc(t('Last used: {date}.', { date: day(x.lastUsed) }))}${x.rounds < FEW ? ` ${t('With so few rounds the win rate says little.')}` : ''}</p></div>
    <ol class="list">${steps.map(s => `<li class="tstep"><span class="${s.type}">${icon(s.type)}</span><div><h2>${s.n}. ${esc(s.target)} ${from(s)}</h2>
      <p class="${s.type}"><b>${t(TYPES[s.type])}</b>${s.player ? `, ${esc(s.player)}` : ''}, ${esc(t(s.technique).replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()))}</p>
      <p>${out(s.url, t('This throw on nades.ai'))}</p>
      <p>${s.l ? `<a href="${href(M.id, 'lineups', s.l.id, { exec: x.id })}">${esc(t('Similar here: {name}', { name: fullName(s.l) }))}</a>${s.sameStart ? '' : ` (${t('thrown from another place')})`}` : t('No similar lineup in this library yet.')}</p></div></li>`).join('')}</ol>
    <p class="note">${t('Players and techniques are the most common ones for this team. In other rounds it may have thrown differently. Similar lineups were matched by position names only. Nothing here was tested in the game.')}<br><br>${out(x.source.url, t('See the tactic on {site}', { site: x.source.name }))}</p>`;
  // Two steps can point to one similar lineup, which is drawn once.
  const drawn = steps.filter((s, i) => s.l && steps.findIndex(o => o.l === s.l) === i), levels = new Set(drawn.map(s => s.l.to.level));
  if (drawn.length && !levels.has(level)) level = [...levels][0];
  paint({ paths: drawn.length ? drawn.map(({ l, n }) => ({ from: l.start, to: l.to, type: l.type, id: l.id, step: n, label: `${n}. ${fullName(l)}` })) : null, callouts: M.callouts, quiet: true },
    t(drawn.length ? 'The map shows similar lineups from this library, not the exact throws of the team.' : 'This library has no similar lineups for this tactic, so the map shows no throws.'), drawn.length ? x.id : '', true);
}
function mix(e) {
  const n = {}; e.steps.forEach(s => { const t = s.type || all[e.map].lineups.find(l => l.id === s.lineup).type; n[t] = (n[t] || 0) + 1; });
  return Object.entries(n).map(([t, k]) => `<span class="${t}">${icon(t)}${k}</span>`).join('');
}

/* ---------- quiz ---------- */
const quizCtx = () => ({ map: M, store, setLevel: l => { level = l; }, level: () => level, paint, esc, place, panel: $('#panel') });
function renderQuiz() {
  document.title = `${t('{map} quiz', { map: M.name })} | Lineup Room`;
  quizView(quizCtx());
}

/* ---------- callouts ---------- */
const LANG = { uk: 'Ukrainian guides', ru: 'Russian-language guides' };
const place = c => c.height ? t(c.height) : M.radar.lower ? t(c.level === 'lower' ? 'Lower level' : 'Upper level') : '';
function renderCallouts() {
  document.title = `${t('{map} callouts', { map: M.name })} | Lineup Room`;
  const c = M.callouts.find(x => x.id === S.id);
  if (c) level = c.level;
  if (!$('#co-list') || $('#co-list').dataset.map !== M.id) {
    $('#panel').innerHTML = `<div class="head"><h1>${esc(t('{map} callouts', { map: M.name }))}</h1><p>${t('{n} positions', { n: M.callouts.length })}</p></div>
      <div class="filters" style="margin-top:4px"><label class="search">${icon('search')}<input id="cq" type="search" placeholder="${t('Search a callout or another name')}" aria-label="${t('Search a callout')}" autocomplete="off" value="${esc(S.f.q)}"></label></div><div id="co-card" aria-live="polite"></div><div id="co-list" data-map="${M.id}"></div>`;
  }
  updateCallouts();
}
function updateCallouts() {
  const c = M.callouts.find(x => x.id === S.id), found = findCallouts(M.callouts, S.f.q);
  if (c) {
    const near = live(M.lineups).filter(l => touches(l, c)).length;
    $('#co-card').innerHTML = `<div class="cocard"><h2>${esc(c.name)}</h2>${place(c) ? `<p><b>${esc(place(c))}</b></p>` : ''}<p>${c.aliases.length ? `${t('Also called')}: ${esc(c.aliases.join(', '))}` : t('No other common English name')}</p>${Object.entries(LANG).filter(([k]) => c.regional?.[k]).map(([k, n]) => `<p>${t(n)}: <span lang="${k}">${esc(c.regional[k].join(', '))}</span></p>`).join('')}${near ? `<div class="big"><a class="btn" style="text-decoration:none" href="${href(M.id, 'lineups', '', { at: c.id, kind: 'all' })}">${t('{n} lineups at or from here', { n: near })}</a></div>` : ''}</div>`;
  } else $('#co-card').innerHTML = '';
  const areas = [...new Set([...M.areas, ...M.callouts.map(x => x.area)])];
  $('#co-list').innerHTML = found.length ? areas.map(a => {
    const cs = found.filter(x => x.area === a).sort((x, y) => y.major - x.major || x.name.localeCompare(y.name));
    return cs.length ? `<section class="cgroup"><h2>${esc(a)}</h2>${cs.map(x => `<button class="co ${x.id === S.id ? 'on' : ''}" data-co="${esc(x.id)}"><b>${esc(x.name)}${place(x) ? ` <small>${esc(place(x))}</small>` : ''}</b><span>${esc(x.aliases.join(', '))}${x.regional ? `<i>${esc([...new Set(Object.values(x.regional).flat())].join(', '))}</i>` : ''}</span></button>`).join('')}</section>` : '';
  }).join('') + `<p class="note">${t('Names in Cyrillic come from published guides, not from a survey of players:')} ${M.regionalSources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)} (${t(s.lang === 'uk' ? 'Ukrainian' : 'Russian')})</a>`).join(', ')}.</p>` : `<div class="empty"><p>${t('No callout with that name on this map.')}</p></div>`;
  if (S.f.q && found.length && !found.some(x => x.level === level)) level = found[0].level;
  paint({ callouts: S.f.q ? found : M.callouts, active: S.id }, radar.zoom > 1.2 ? '' : t('Zoom in to see the smaller positions'));
}

/* ---------- about ---------- */
async function renderAbout() {
  document.title = `${t('How it was checked')} | Lineup Room`;
  $('#stage').hidden = true; $('#app').classList.add('wide'); $('#app').classList.remove('open'); renderNav();
  const no = routeNo; $('#panel').innerHTML = `<p class="loading">${t('Loading…')}</p>`;
  let text;
  try { [text] = await Promise.all([loadText(`data/i18n/about.${current()}.html`), loadAll()]); } catch { $('#panel').innerHTML = `<p class="empty">${t('The data did not load.')} <button onclick="location.reload()">${t('Reload the page')}</button></p>`; return; }
  if (no !== routeNo) return;
  const rows = site.maps.map(m => { const L = all[m.id].lineups, V = live(L), n = f => V.filter(f).length; return [m.name, all[m.id].callouts.length, n(l => l.type === 'smoke'), n(l => l.type === 'molotov'), n(l => l.type === 'flash'), n(l => l.type === 'he'), V.length, L.length - V.length]; });
  const sum = rows[0].map((_, i) => i ? rows.reduce((a, r) => a + r[i], 0) : t('All maps'));
  const every = Object.values(all).flatMap(d => d.lineups), count = f => every.filter(f).length;
  const checks = k => count(l => l.verification.inGame.status === k);
  const fill = {
    season: esc(t(site.season)), date: day(site.updated), hidden: sum[7], repo: REPO,
    tutorials: count(l => l.kind === 'tutorial'), pro: count(l => l.kind !== 'tutorial'),
    seen: checks('seen-in-pro-matches'), replayed: checks('third-party-replay'), untested: checks('not-tested'),
    table: `<div class="tbl" tabindex="0" role="region" aria-label="${t('Content by map')}"><table><thead><tr>${['Map', 'Callouts', 'Smokes', 'Molotovs', 'Flashes', 'HE', 'Shown', 'Hidden'].map(h => `<th scope="col">${t(h)}</th>`).join('')}</tr></thead><tbody>${[...rows, sum].map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
    pool: `<ul>${site.poolSource.map(u => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(new URL(u).hostname.replace('www.', ''))}</a></li>`).join('')}</ul>`,
  };
  $('#panel').innerHTML = `<article class="doc">${text.replace(/\{(\w+)\}/g, (a, k) => fill[k] ?? a)}</article>`;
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
  const b = e.target.closest('button'); if (!b || !M) return;
  const d = b.dataset, vid = $('#vid');
  if (d.quiz) return quizClick(quizCtx(), d.quiz, d.v);
  if (d.f) {
    if (d.f === 'type') { const s = new Set(S.f.type.split(',').filter(Boolean)); s.has(d.v) ? s.delete(d.v) : s.add(d.v); setFilter({ type: [...s].join(',') }); }
    else if (d.f === 'kind') setFilter({ kind: d.v });
    else setFilter({ [d.f]: S.f[d.f] === d.v ? '' : d.v, ...(d.f === 'show' && d.v !== 'todo' && S.f.show !== d.v ? { kind: 'all' } : {}) });
  } else if (d.tog) {
    const id = b.closest('[data-id]')?.dataset.id || S.id, r = store.toggle(d.tog, id);
    toast(t(!r.saved ? 'This browser blocks saving, so it lasts only until you close the page.' : d.tog === 'fav' ? (r.on ? 'Added to favorites' : 'Removed from favorites') : r.on ? 'Marked as learned' : 'Marked as not learned'));
  } else if (d.co) location.hash = href(M.id, 'callouts', d.co === S.id ? '' : d.co, S.f);
  else if (d.seek != null) { vid.currentTime = +d.seek; vid.play().catch(() => {}); }
  else if (d.act === 'replay') { vid.currentTime = 0; vid.play().catch(() => {}); }
  else if (d.act === 'slow') { const on = vid.playbackRate === 1; vid.playbackRate = on ? .5 : 1; vid.defaultPlaybackRate = vid.playbackRate; b.setAttribute('aria-pressed', on); }
  else if (d.act === 'share') copy(location.href.split('#')[0] + href(M.id, S.mode, S.id), t('Link copied'));
  else if (d.act === 'more') { moreFilters = !moreFilters; updateList(); }
  else if (d.act === 'both') setFilter({ kind: 'all' });
  else if (d.act === 'big') {
    const on = !store.pref('big'); store.setPref('big', on); $('#app').classList.toggle('big', on);
    b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = t(on ? 'Show the map' : 'Larger video');
    $('#panel').scrollTop = 0;
  }
  else if (d.act === 'setpos') copy(lineupNow().setpos, t('Command copied'));
  else if (d.act === 'unpick') { picked = null; updateList(); }
  else if (d.act === 'clear') { const old = S.f.old; setFilter({ ...Object.fromEntries(FILTERS.map(k => [k, ''])), old, kind: S.f.kind }); $('#q').value = ''; }
  else if (d.act === 'old') setFilter({ old: S.f.old ? '' : '1' });
}
function onMapPick(ids) {
  if (S.mode === 'quiz') return quizPick(quizCtx(), ids);
  if (S.mode === 'executes') { location.hash = href(M.id, 'lineups', ids, { exec: S.id }); return; }
  if (S.mode === 'callouts') { location.hash = href(M.id, 'callouts', ids === S.id ? '' : ids, S.f); return; }
  const list = ids.split(' ');
  if (list.length === 1) { location.hash = href(M.id, 'lineups', list[0], S.f); return; }
  if (S.id) { picked = new Set(list); location.hash = href(M.id, 'lineups', '', { ...S.f, exec: '' }); return; }
  const same = picked && list.every(i => picked.has(i)) && picked.size === list.length;
  picked = same ? null : new Set(list); updateList();
  if (picked && matchMedia('(max-width:860px)').matches) $('#results').scrollIntoView({ block: 'start', behavior: 'smooth' });
  else if (picked) $('#panel').scrollTop = 0;
}
/** Close what is open and go back to its list, with the filters and scroll position kept. */
function closeOpen() {
  if (!M || S.map === 'about' || S.mode === 'quiz') return;
  if (!S.id) { if (picked) { picked = null; updateList(); } return; }
  if (S.mode === 'lineups' && S.f.exec) location.hash = href(M.id, 'executes', S.f.exec);
  else location.hash = href(M.id, S.mode, '', S.f);
}
function onKey(e) {
  if (e.key !== 'Escape' || e.defaultPrevented || document.fullscreenElement || e.target.matches?.('input')) return;
  if ($('#app').classList.contains('big')) $('[data-act=big]').click();
  else closeOpen();
}
function onStore() {
  renderNav();
  if (!M || S.map === 'about') return;
  if (S.mode === 'lineups' && !S.id) updateList();
  else if (S.mode === 'executes' && S.id) { const y = $('#panel').scrollTop; renderExecutes(); $('#panel').scrollTop = y; }
  else if (S.mode === 'lineups') document.querySelectorAll('.detail [data-tog]').forEach(b => {
    const on = store.has(b.dataset.tog, S.id); b.setAttribute('aria-pressed', on);
    b.querySelector('span').textContent = t(b.dataset.tog === 'fav' ? (on ? 'Favorite' : 'Add to favorites') : on ? 'Learned' : 'Mark as learned');
  });
}
const loadAll = () => Promise.all(site.maps.map(async m => { all[m.id] = await loadMap(m.id); }));


/* ---------- language ---------- */
function renderLangs() {
  $('#langs').innerHTML = Object.entries(LANGS).map(([k, [short, name]]) => `<button data-lang="${k}" lang="${k}" aria-pressed="${k === current()}" aria-label="${short}, ${name}" title="${name}">${short}</button>`).join('');
}
async function changeLang(next) {
  if (next === current()) return;
  try { await setLang(next); } catch { return toast(t('The language did not load. Check your connection.')); }
  store.setPref('lang', next); renderLangs();
  $(`#langs [data-lang=${next}]`).focus({ preventScroll: true });
  if (S.map === 'about') return renderAbout();
  if (!M) return;
  // Everything is drawn again, so keep the place in the list and in the video.
  const y = scroller().scrollTop, at = $('#vid')?.currentTime, floor = level;
  $('#panel').innerHTML = ''; renderNav(); render();
  if (level !== floor && S.mode === 'lineups' && S.id) { level = floor; showPath(lineupNow()); }
  scroller().scrollTop = y;
  if (at) $('#vid').currentTime = at;
}

async function start() {
  $('#langs').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) changeLang(b.dataset.lang); });
  await setLang(pick(store.pref('lang'))).catch(() => {});
  renderLangs();
  try { [site, executes, teams] = await Promise.all([loadMaps(), loadExecutes(), loadTeams()]); } catch { $('#panel').innerHTML = `<p class="empty">${t('The data did not load.')} <button onclick="location.reload()">${t('Reload the page')}</button></p>`; return; }
  radar = new Radar($('#map'), $('#viewport'), onMapPick, closeOpen);
  addEventListener('keydown', onKey);
  $('#panel').addEventListener('click', onPanelClick);
  // A missing picture should leave the plain tile, not the browser's broken image mark.
  $('#panel').addEventListener('error', e => { if (e.target.matches?.('.thumb img')) e.target.remove(); else if (e.target.matches?.('.aimimg img')) e.target.closest('figure').remove(); }, true);
  $('#panel').addEventListener('input', e => { if (e.target.matches('#q,#cq')) setFilter({ q: e.target.value }); });
  $('#levels').addEventListener('click', e => {
    const b = e.target.closest('[data-level]'); if (!b) return; level = b.dataset.level;
    if (S.mode === 'quiz') return renderQuiz();
    if (S.mode === 'executes') return renderExecutes();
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
