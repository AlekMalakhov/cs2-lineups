// Callout quiz: the radar hides every name, and the player finds or names a position.
import { t } from './i18n.js';

const ROUND = 10;
let q = null;

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const key = (map, c) => `${map.id}/${c.id}`;
const mainOnly = store => store.pref('quizAll') !== true;
const pool = (map, store) => map.callouts.filter(c => c.major || !mainOnly(store));
const sameSpot = (a, b) => a.level === b.level && (a.pair === b.id || b.pair === a.id);

function start(ctx, type) {
  const { map, store } = ctx, all = pool(map, store);
  // Names that repeat on another floor are asked with the floor, so they stay in.
  // Two positions on top of each other cannot be told apart by a click, so those are only named.
  const fit = type === 'find' ? all.filter(c => !c.pair) : all;
  const known = c => store.has('known', key(map, c));
  const order = [...shuffle(fit.filter(c => !known(c))), ...shuffle(fit.filter(known))];
  q = { map: map.id, type, items: shuffle(order.slice(0, ROUND)), i: 0, right: 0, wrong: [], answer: null };
  prepare(ctx);
}

function prepare(ctx) {
  const c = q.items[q.i];
  q.answer = null;
  if (!c) return;
  ctx.setLevel(c.level);
  if (q.type === 'name') {
    const near = ctx.map.callouts.filter(o => o.name !== c.name && !sameSpot(o, c) && !c.aliases.includes(o.name))
      .sort((a, b) => (a.level !== c.level) - (b.level !== c.level) || Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y));
    const seen = new Set(), others = near.filter(o => !seen.has(o.name) && seen.add(o.name)).slice(0, 7);
    q.choices = shuffle([c, ...shuffle(others).slice(0, 3)]);
  }
}

function answer(ctx, id) {
  if (!q || q.answer || !q.items[q.i]) return;
  const c = q.items[q.i], ok = id === c.id;
  q.answer = { id, ok };
  ok ? q.right++ : q.wrong.push(c);
  ctx.store.set('known', key(ctx.map, c), ok);
  quizView(ctx);
  ctx.panel.querySelector('[data-quiz=next]')?.focus();
}

export function quizPick(ctx, id) { if (q?.type === 'find') answer(ctx, id); }

export function quizClick(ctx, action, v) {
  if (action === 'start') start(ctx, v);
  else if (action === 'size') { ctx.store.setPref('quizAll', v === 'all'); }
  else if (action === 'answer') return answer(ctx, v);
  else if (action === 'next') { q.i++; prepare(ctx); }
  else if (action === 'stop') q = null;
  quizView(ctx);
}

export function quizView(ctx) {
  const { map, store, esc, paint, panel, place } = ctx;
  if (q && q.map !== map.id) q = null;
  const all = pool(map, store), known = all.filter(c => store.has('known', key(map, c))).length;
  const head = `<div class="head"><h1>${esc(t('{map} quiz', { map: map.name }))}</h1><p>${t('{done} of {total} known', { done: known, total: all.length })}</p></div><div class="meter"><b style="width:${known / all.length * 100}%"></b></div>`;

  if (!q) {
    panel.innerHTML = `${head}<div class="quiz"><p>${t('Practice the callouts with the names hidden. A round has 10 questions and starts with the ones you do not know yet.')}</p>
      <div class="big"><button class="btn go" data-quiz="start" data-v="find">${t('Find the spot')}</button><button class="btn go" data-quiz="start" data-v="name">${t('Name the spot')}</button></div>
      <div class="row" role="group" aria-label="${t('Which positions')}"><button class="chip" data-quiz="size" data-v="main" aria-pressed="${mainOnly(store)}">${t('Main positions')}</button><button class="chip" data-quiz="size" data-v="all" aria-pressed="${!mainOnly(store)}">${t('All positions')}</button></div></div>`;
    paint({ dots: all.filter(c => c.level === ctx.level()) });
    return;
  }

  const c = q.items[q.i];
  if (!c) {
    panel.innerHTML = `${head}<div class="quiz" aria-live="polite"><h2>${t('{done} of {total} right', { done: q.right, total: q.items.length })}</h2>
      ${q.wrong.length ? `<p>${t('Look at these again:')}</p><ul>${q.wrong.map(w => `<li><a href="#/${map.id}/callouts/${encodeURIComponent(w.id)}">${esc(w.name)}</a></li>`).join('')}</ul>` : `<p>${t('No mistakes in this round.')}</p>`}
      <div class="big"><button class="btn go" data-quiz="start" data-v="${q.type}">${t('Next round')}</button><button class="btn" data-quiz="stop">${t('Change the quiz')}</button></div></div>`;
    paint({ dots: q.wrong.filter(w => w.level === ctx.level()).map(w => ({ ...w, state: 'bad', text: w.name })) });
    return;
  }

  const a = q.answer, floor = place(c) && !(q.type === 'name' && c.height) ? ` <span>${esc(place(c))}</span>` : '';
  const picked = a && map.callouts.find(o => o.id === a.id);
  const verdict = a ? `<p class="verdict ${a.ok ? 'ok' : 'bad'}">${a.ok ? esc(t('Right. This is {name}.', c)) : q.type === 'find' ? esc(t('That was {wrong}. {name} is marked in green.', { wrong: picked.name, name: c.name })) : esc(t('This is {name}.', c))}${c.aliases.length ? ` ${t('Also called')}: ${esc(c.aliases.join(', '))}.` : ''}</p>` : '';
  panel.innerHTML = `${head}<div class="quiz"><p>${t('Question {i} of {total}', { i: q.i + 1, total: q.items.length })}</p>
    <h2>${q.type === 'find' ? esc(t('Where is {name}?', c)) : c.height ? `${t('What is this spot called?')} <span>${esc(t(c.height))}</span>` : t('What is this spot called?')}${q.type === 'find' ? floor : ''}</h2>
    ${q.type === 'find' ? (a ? '' : `<p>${t('Select a dot on the map.')}</p>`) : `<div class="choices">${q.choices.map(o => `<button class="btn ${a ? (o.id === c.id ? 'right' : o.id === a.id ? 'wrong' : '') : ''}" data-quiz="answer" data-v="${esc(o.id)}" ${a ? 'disabled' : ''}>${esc(o.name)}</button>`).join('')}</div>`}
    <div aria-live="polite">${verdict}</div>
    <div class="big">${a ? `<button class="btn go" data-quiz="next">${t(q.i + 1 < q.items.length ? 'Next question' : 'See the result')}</button>` : ''}<button class="btn" data-quiz="stop">${t('Stop')}</button></div></div>`;

  const here = all.filter(o => o.level === ctx.level());
  if (q.type === 'find') {
    paint({ dots: here.map(o => ({ ...o, pick: !a, state: a ? (o.id === c.id ? 'good' : o.id === a.id ? 'bad' : '') : '', text: a && (o.id === c.id || o.id === a.id) ? o.name : '' })) });
  } else {
    paint({ dots: c.level === ctx.level() ? [{ ...c, state: a ? 'good' : 'ask', text: a ? c.name : '' }] : [] });
  }
}
