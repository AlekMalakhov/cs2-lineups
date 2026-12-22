import { GLYPH } from './icons.js';
import { t } from './i18n.js';

const NS = 'http://www.w3.org/2000/svg';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const reach = { min: 1, max: 7 };

/**
 * Radar with pan and zoom. Marks are placed in screen pixels, so labels and pins
 * keep one readable size while the radar underneath scales.
 */
export class Radar {
  constructor(svg, box, onPick, onEmpty) {
    this.svg = svg; this.box = box; this.onPick = onPick; this.onEmpty = onEmpty;
    svg.innerHTML = '<g class="img"></g><g class="marks"></g>';
    this.img = svg.firstChild; this.marks = svg.lastChild;
    this.zoom = 1; this.dx = 0; this.dy = 0; this.scene = null;
    this.pointers = new Map(); this.moved = 0;
    new ResizeObserver(() => this.draw()).observe(box);
    this.bind();
  }

  setMap(map, level) {
    const src = map.radar[level];
    if (this.src !== src) {
      this.src = src;
      this.img.innerHTML = `<image href="${esc(src)}" width="1024" height="1024"/>`;
    }
    if (this.mapId !== map.id) { this.mapId = map.id; this.bounds = map.bounds; this.zoom = 1; this.dx = this.dy = 0; }
  }

  /** `fit` names what is shown. When it changes, the view moves in on the throws, or back out. */
  show(scene, fit = '') {
    this.scene = scene;
    if (fit !== this.fitKey && (fit || this.fitKey)) { this.fitKey = fit; this.frame(scene.paths); }
    this.draw();
  }

  frame(paths) {
    this.zoom = 1; this.dx = this.dy = 0;
    if (!paths || !this.box.clientWidth) return;
    const g = this.geometry(), pts = paths.flatMap(p => [p.from, p.to]);
    const xs = pts.map(p => g.ox + p.x * g.k), ys = pts.map(p => g.oy + p.y * g.k);
    const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    this.zoom = Math.max(1, Math.min(2.2, (g.W - 130) / w, (g.H - 170) / h));
    const n = this.geometry(), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    this.dx = g.W / 2 - (n.ox + (cx - g.ox) / g.k * n.k);
    this.dy = g.H / 2 + 20 - (n.oy + (cy - g.oy) / g.k * n.k);
    this.clamp();
  }

  reset() { this.zoom = 1; this.dx = this.dy = 0; this.draw(); }

  geometry() {
    const W = this.box.clientWidth, H = this.box.clientHeight;
    const [x0, y0, x1, y1] = this.bounds;
    const top = 58, side = W < 600 ? 6 : 26, low = W < 600 ? 8 : 34;
    const fit = Math.min((W - side * 2) / (x1 - x0), (H - top - low) / (y1 - y0));
    const k = fit * this.zoom;
    return {
      W, H, k,
      ox: W / 2 - (x0 + x1) / 2 * k + this.dx,
      oy: top + (H - top - low) / 2 - (y0 + y1) / 2 * k + this.dy,
    };
  }

  clamp() {
    const { W, H } = this.geometry(), m = this.zoom - 1;
    this.dx = Math.max(-W * m / 2 - 40 * m, Math.min(W * m / 2 + 40 * m, this.dx));
    this.dy = Math.max(-H * m / 2 - 40 * m, Math.min(H * m / 2 + 40 * m, this.dy));
  }

  zoomAt(f, px, py) {
    const z = Math.max(reach.min, Math.min(reach.max, this.zoom * f));
    const g = this.geometry(), r = z / this.zoom;
    if (r === 1) return;
    const wx = (px - g.ox) / g.k, wy = (py - g.oy) / g.k;
    this.zoom = z;
    const n = this.geometry();
    this.dx += px - (n.ox + wx * n.k);
    this.dy += py - (n.oy + wy * n.k);
    this.clamp(); this.draw();
  }

  bind() {
    const b = this.box, at = e => { const r = b.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    b.addEventListener('wheel', e => { e.preventDefault(); this.zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0018)), ...at(e)); }, { passive: false });
    b.addEventListener('pointerdown', e => {
      if (e.target.closest('.zoom')) return;
      this.pointers.set(e.pointerId, at(e));
      if (this.pointers.size === 1) this.moved = 0;
    });
    b.addEventListener('pointermove', e => {
      const last = this.pointers.get(e.pointerId);
      if (!last) return;
      const now = at(e), all = [...this.pointers.entries()];
      if (all.length === 2) {
        const other = all.find(([id]) => id !== e.pointerId)[1];
        const d0 = Math.hypot(last[0] - other[0], last[1] - other[1]), d1 = Math.hypot(now[0] - other[0], now[1] - other[1]);
        this.pointers.set(e.pointerId, now); this.moved = 99;
        if (d0 > 0) this.zoomAt(d1 / d0, (now[0] + other[0]) / 2, (now[1] + other[1]) / 2);
        return;
      }
      const mx = now[0] - last[0], my = now[1] - last[1];
      this.moved += Math.abs(mx) + Math.abs(my);
      if (this.moved < 6) return;
      if (!b.hasPointerCapture(e.pointerId)) b.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, now);
      b.classList.add('drag');
      this.dx += mx; this.dy += my; this.clamp(); this.draw();
    });
    const up = e => { this.pointers.delete(e.pointerId); if (!this.pointers.size) b.classList.remove('drag'); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(name => b.addEventListener(name, up));
    b.addEventListener('click', e => {
      if (this.moved >= 6) return;
      const m = e.target.closest('[data-pick]');
      if (!m) { if (!e.target.closest('.pin, .zoom')) this.onEmpty(); return; }
      // Dots can overlap on a small map: take the closest one, and a second tap takes the one behind it.
      if (e.target.matches('circle') && !m.matches('.pin')) return this.onPick(this.closest(...at(e)) || m.dataset.pick);
      this.onPick(m.dataset.pick);
    });
    this.svg.addEventListener('keydown', e => {
      const m = e.target.closest('[data-pick]');
      if (m && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.onPick(m.dataset.pick); }
    });
  }

  closest(px, py) {
    const near = this.spots.map(s => ({ ...s, d: Math.hypot(s.x - px, s.y - py) })).filter(s => s.d <= 16).sort((a, b) => a.d - b.d);
    return (near[0]?.id === this.scene.active && near[1] || near[0])?.id;
  }

  draw() {
    if (!this.scene || !this.bounds || !this.box.clientWidth) return;
    const g = this.geometry(), s = this.scene, solo = s.paths?.length === 1 && !s.paths[0].step;
    // At full view one finger scrolls the page; once zoomed in it moves the map.
    this.box.classList.toggle('zoomed', this.zoom > 1.01);
    this.svg.setAttribute('viewBox', `0 0 ${g.W} ${g.H}`);
    this.img.setAttribute('transform', `translate(${g.ox} ${g.oy}) scale(${g.k})`);
    this.img.style.opacity = s.paths ? .75 : 1;
    const P = p => [g.ox + p.x * g.k, g.oy + p.y * g.k];
    this.spots = [];
    const taken = [], free = r => taken.every(o => r[0] > o[2] || r[2] < o[0] || r[1] > o[3] || r[3] < o[1]);
    const focus = document.activeElement?.closest?.('.marks [data-pick]')?.dataset.pick;
    let out = '', pins = '';

    // Next to one open lineup, other grenades that land on the same spot share its pin.
    const landing = solo && P(s.paths[0].to), here = [];
    const others = (s.lineups || []).filter(l => {
      if (!solo || l.id === s.paths[0].id) return !solo;
      const [x, y] = P(l.to), same = l.to.level === s.paths[0].to.level && Math.hypot(x - landing[0], y - landing[1]) < 25;
      if (same) here.push(l.id);
      return !same;
    });
    let top = '';

    for (const { from, to, type, id, step, label } of s.paths || []) {
      const [ax, ay] = P(from), [bx, by] = P(to), fade = p => p.level === s.level ? 1 : .55;
      // A straight line on purpose: it joins the two spots and does not claim to be the flight path.
      out += `<g class="pin ${type}"><path class="path" style="stroke:var(--k);opacity:${solo ? 1 : .6}" d="M${ax} ${ay}L${bx} ${by}"/>
        <circle class="start" style="stroke:var(--k);opacity:${fade(from)}" cx="${ax}" cy="${ay}" r="${solo ? 7 : 5}"/><circle cx="${ax}" cy="${ay}" r="${solo ? 2.5 : 1.5}" style="fill:var(--k)"/></g>`;
      top += solo ? pin(bx, by, type, here.length + 1, 'on', here.length ? [id, ...here].join(' ') : '', here.length ? t('{n} lineups at this spot', { n: here.length + 1 }) : t('Landing spot'))
        : pin(bx, by, type, step, '', id, label, true);
      taken.push([ax - 10, ay - 10, ax + 10, ay + 10], [bx - 15, by - 15, bx + 17, by + 15]);
      if (!solo) continue;
      for (const [name, x, y, low] of [['Throw', ax, ay, ay > by], ['Lands', bx, by, by >= ay]]) {
        const ty = y + (low ? 28 : -18);
        top += `<g class="lab" style="pointer-events:none"><text x="${x}" y="${ty}" font-size="15" stroke-width="4">${t(name)}</text></g>`;
        taken.push([x - 20, ty - 13, x + 20, ty + 4]);
      }
    }

    for (const d of s.dots || []) {
      const [x, y] = P(d);
      if (d.pick) this.spots.push({ id: d.id, x, y });
      out += `<g class="qdot ${d.state || ''}" ${d.pick ? `data-pick="${esc(d.id)}" tabindex="0" role="button" aria-label="${t('Unnamed position')}"` : ''}><circle class="hit" cx="${x}" cy="${y}" r="14"/><circle class="d" cx="${x}" cy="${y}" r="${d.state ? 8 : 6}"/>
        ${d.text ? `<g class="lab"><text x="${x}" y="${y - 13}" font-size="17" stroke-width="4">${esc(d.text)}</text></g>` : ''}</g>`;
    }

    if (s.lineups) {
      const groups = [];
      for (const l of others) {
        if (l.to.level !== s.level) continue;
        const [x, y] = P(l.to), c = groups.find(q => Math.hypot(q.x - x, q.y - y) < 25);
        c ? c.items.push(l) : groups.push({ x, y, items: [l] });
      }
      for (const c of groups) {
        const n = c.items.length, types = new Set(c.items.map(l => l.type));
        const label = n === 1 ? t('{target} from {place}', { target: c.items[0].target, place: c.items[0].from }) : t('{n} lineups at {where}', { n, where: [...new Set(c.items.map(l => l.target))].slice(0, 2).join(', ') });
        const on = s.picked && c.items.some(l => s.picked.has(l.id));
        pins += pin(c.x, c.y, types.size === 1 ? c.items[0].type : 'mixed', n, on ? 'on' : solo ? 'faint' : s.picked ? 'dimmed' : '', c.items.map(l => l.id).join(' '), label);
        taken.push([c.x - 15, c.y - 15, c.x + 17, c.y + 15]);
      }
    }

    if (s.callouts) {
      const quiet = s.quiet, order = s.callouts.filter(c => c.level === s.level)
        .sort((a, b) => (b.id === s.active) - (a.id === s.active) || b.major - a.major);
      for (const c of order) {
        if (quiet && !c.major) continue;
        const [x, y] = P(c), size = c.major ? (g.W < 600 ? 15 : 17) : (g.W < 600 ? 13.5 : 14.5);
        const w = c.name.length * size * .43 / 2 + 3, on = c.id === s.active;
        let ty = null;
        for (const cy of quiet ? [y + size * .35] : [y - 7, y + size + 5]) {
          const r = [x - w, cy - size * .8, x + w, cy + 3];
          if (free(r)) { ty = cy; taken.push(r); break; }
        }
        if (quiet) {
          if (ty !== null) out += `<g class="lab minor" style="pointer-events:none;opacity:.8"><text x="${x}" y="${ty}" font-size="${size - 1.5}" stroke-width="3.5">${esc(c.name)}</text></g>`;
          continue;
        }
        this.spots.push({ id: c.id, x, y });
        const dot = ty === null && !on;
        out += `<g class="lab ${c.major ? '' : 'minor'} ${on ? 'on' : ''} ${dot ? 'dot' : ''}" data-pick="${esc(c.id)}" tabindex="0" role="button" aria-label="${esc([c.name, ...c.aliases].join(', '))}">
          <circle class="hit" cx="${x}" cy="${y}" r="13"/><circle cx="${x}" cy="${y}" r="${on ? 5 : c.major ? 3.2 : 2.5}" stroke-width="1.5"/>
          <text x="${x}" y="${ty ?? y - 7}" font-size="${size}" stroke-width="4">${esc(c.name)}</text></g>`;
      }
    }
    if (s.ring) { const [x, y] = P(s.ring); pins += `<circle class="spot" cx="${x}" cy="${y}" r="17"/>`; }
    this.marks.innerHTML = out + pins + top;
    if (focus) this.marks.querySelector(`[data-pick="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }
}

function pin(x, y, type, n, cls, pick, label, badge = n > 1) {
  const attrs = pick ? `data-pick="${esc(pick)}" tabindex="0" role="button" aria-label="${esc(label)}"` : `aria-label="${esc(label)}"`;
  const inner = type === 'mixed'
    ? `<text class="num" x="${x}" y="${y + 4.5}" style="fill:var(--text);font-size:13px">${n}</text>`
    : `<g class="g" transform="translate(${x - 9} ${y - 9}) scale(.75)">${GLYPH[type]}</g>` +
      (badge ? `<circle class="n" cx="${x + 11}" cy="${y - 10}" r="7.5"/><text x="${x + 11}" y="${y - 6.2}">${n}</text>` : '');
  return `<g class="pin ${type} ${cls}" ${attrs}><title>${esc(label)}</title><circle class="bg" cx="${x}" cy="${y}" r="13"/>${inner}</g>`;
}
