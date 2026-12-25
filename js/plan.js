// Pure planning logic, no DOM. Works backwards from when each course is served.
// Times are minutes from midnight on the day; negative means the day before.
import { DISHES, AISLES, BEEF } from './data.js';

export const OVEN_SPACE = 9;
const GRID = 5;
const PREHEAT = 5;
const CLEAR = 90; // prep that can be done ahead is finished this long before mains

export function christmas(now = new Date()) {
  const y = now.getFullYear() + (now.getMonth() === 11 && now.getDate() > 25 ? 1 : 0);
  return `${y}-12-25`;
}

export const defaults = () => ({
  dishes: Object.fromEntries(DISHES.filter(d => d.on).map(d => [d.id, true])),
  custom: [], adults: 8, kids: 0,
  date: christmas(), serve: '13:45', starterGap: 30, pudGap: 60,
  ovens: 1, rings: 4, air: 0, slow: 0, method: {}, cooks: 1, names: ['', '', '', ''], helpers: 0, helperNames: ['', '', '', ''], view: 'all', fan: true,
  night: false, nightStart: '18:00', nightOff: {},
  times: {}, weights: {}, beef: 'medium', foilOn: {}, foilOff: {}, place: {}, recipes: {}, frozen: false,
  have: {}, extras: [], done: {}, at: {}, snooze: {}, moves: {}, after: {}, whom: {},
});

const num = (v, lo, hi, d) => {
  const n = v === '' || v == null ? NaN : Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
const obj = (o, f) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {})
  .map(([k, v]) => [k, f(v)]).filter(([, v]) => v !== undefined));
const str = (s, n) => String(s ?? '').slice(0, n);
// Only ordinary web addresses, so a shared plan cannot carry a script link.
export function webLink(v) {
  try { const u = new URL(String(v).trim()); return /^https?:$/.test(u.protocol) && u.href.length < 500 ? u.href : undefined; } catch { return undefined; }
}
const flag = v => (v ? true : undefined);
const four = a => Array.from({ length: 4 }, (_, i) => str(Array.isArray(a) ? a[i] : '', 20).trim());
const clock = (s, d) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : d);

// Shared links and old saves are untrusted, so everything is rebuilt field by field.
export function clean(raw) {
  const d = defaults();
  if (!raw || typeof raw !== 'object') return d;
  const arr = a => (Array.isArray(a) ? a.slice(0, 60) : []);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(raw.date) && !isNaN(new Date(raw.date + 'T12:00')) ? raw.date : d.date;
  return {
    dishes: raw.dishes ? obj(raw.dishes, flag) : d.dishes,
    custom: arr(raw.custom).filter(c => c && c.name).map((c, i) => ({
      id: /^c\w+$/.test(c.id) ? c.id : 'c' + i, name: str(c.name, 60),
      prep: num(c.prep, 0, 600, 10), cook: num(c.cook, 0, 900, 0),
      where: ['oven', 'hob', 'slow', 'none'].includes(c.where) ? c.where : 'none',
      temp: num(c.temp, 50, 250, 180), ahead: !!c.ahead,
      course: ['main', 'starter', 'pud'].includes(c.course) ? c.course : 'main', shop: str(c.shop, 400),
    })),
    adults: num(raw.adults, 1, 30, d.adults), kids: num(raw.kids, 0, 20, 0),
    date: day, serve: clock(raw.serve, d.serve),
    starterGap: num(raw.starterGap, 10, 120, 30), pudGap: num(raw.pudGap, 10, 240, 60),
    ovens: num(raw.ovens, 1, 3, 1), rings: num(raw.rings, 1, 8, 4),
    air: num(raw.air, 0, 4, 0), slow: num(raw.slow, 0, 2, 0),
    method: obj(raw.method, v => (typeof v === 'string' ? v.slice(0, 20) : undefined)), cooks: num(raw.cooks, 1, 4, 1), fan: raw.fan !== false,
    names: four(raw.names), helperNames: four(raw.helperNames), helpers: num(raw.helpers, 0, 4, 0),
    view: ['all', 'split', ...'01234567'].includes(raw.view) ? raw.view : 'all',
    night: !!raw.night, nightStart: clock(raw.nightStart, d.nightStart), nightOff: obj(raw.nightOff, flag),
    times: obj(raw.times, v => num(v, 0, 900, undefined)),
    foilOn: obj(raw.foilOn, v => num(v, 0, 900, undefined)), foilOff: obj(raw.foilOff, v => num(v, 0, 900, undefined)),
    beef: Object.hasOwn(BEEF, raw.beef) ? raw.beef : 'medium',
    weights: obj(raw.weights, v => num(v, 0.5, 15, undefined)),
    place: obj(raw.place, v => (['oven', 'air', 'oven0', 'oven1', 'oven2'].includes(v) ? v : undefined)),
    recipes: obj(raw.recipes, webLink),
    frozen: !!raw.frozen, have: obj(raw.have, flag), moves: obj(raw.moves, v => num(v, -3000, 3000, undefined)), after: obj(raw.after, flag), whom: obj(raw.whom, v => num(v, 0, 7, undefined)),
    done: obj(raw.done, flag), at: obj(raw.at, v => num(v, 0, 1e14, undefined)), snooze: obj(raw.snooze, v => num(v, 0, 1e14, undefined)),
    extras: arr(raw.extras).map(x => str(x, 80)).filter(Boolean),
  };
}

// People are numbered cooks first, then helpers.
export const team = s => s.cooks + s.helpers;
export const personName = (s, i) => (i < s.cooks ? s.names[i] || `Cook ${i + 1}` : s.helperNames[i - s.cooks] || `Helper ${i - s.cooks + 1}`);
export const portions = s => s.adults + s.kids * 0.5;
export const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const hhmm = m => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};
export const duration = m => {
  const h = Math.floor(m / 60), r = Math.round(m % 60);
  return h ? `${h} hr${r ? ` ${r} min` : ''}` : `${r} min`;
};

function customDish(c) {
  const steps = [];
  if (c.prep) steps.push({ k: 'prep', n: `Prepare: ${c.name}`, m: c.prep, nb: c.ahead ? 'Cover and refrigerate.' : undefined });
  if (c.cook && c.where !== 'none') {
    steps.push({ k: c.where, n: `Cook: ${c.name}`, m: c.cook, t: [c.temp - 20, c.temp + 20, c.temp], u: 1, hold: c.where === 'slow' ? 60 : 15, setting: 'Low' });
  }
  return { id: c.id, key: c.id, name: c.name, cat: c.course, steps, custom: true,
    ing: c.shop.split(',').map(x => x.trim().replaceAll('|', ' ')).filter(Boolean).map(x => `${x}|0||own`) };
}

// A dish as it will be cooked. key keeps each method's own timings and ticks apart.
function cooked(d, s) {
  const m = d.methods?.find(x => x.id === s.method[d.id]);
  if (!m || (m.needs && !s[m.needs])) return { ...d, key: d.id, using: '', missing: m ? m.name : '' };
  return { ...d, key: `${d.id}~${m.id}`, using: m.id, method: m.name, steps: m.steps, ing: [...d.ing, ...(m.ing || [])] };
}

/* ---------- which places can cook a dish ---------- */

// The step that decides where a dish is said to cook: one with an air fryer version, else the longest.
const size = st => (typeof st.m === 'number' ? st.m : 999);
export function homeStep(steps) {
  const cook = steps.map((st, i) => ({ st, i })).filter(x => COOKING.includes(x.st.k) && !x.st.onlyNb);
  return cook.find(x => x.st.af) || cook.sort((a, b) => size(b.st) - size(a.st))[0];
}
// Every place a dish has timings for, with the cooking method that goes with it. The current method comes first.
export function placesFor(id, s) {
  if (s.custom.some(c => c.id === id)) return ['oven', 'hob', 'slow'].map(place => ({ place }));
  const d = DISHES.find(x => x.id === id), using = cooked(d, s).using;
  return [{ id: '', steps: d.steps }, ...(d.methods || [])].sort((a, b) => (b.id === using) - (a.id === using)).flatMap(m => {
    const h = homeStep(m.steps); if (!h) return [];
    return [{ place: h.st.k, method: m.id }, ...(h.st.af ? [{ place: 'air', method: m.id }] : [])];
  });
}
// Put a dish in a place: oven0 to oven2, hob, air, slow or micro. Adds the kit if there is none.
export function putIn(s, id, box) {
  const place = box.replace(/\d$/, ''), hit = placesFor(id, s).find(x => x.place === place);
  if (!hit) return null;
  const n = { ...s, place: { ...s.place }, method: { ...s.method } };
  if (hit.method == null) n.custom = s.custom.map(c => (c.id === id ? { ...c, where: place } : c));
  else if (hit.method) n.method[id] = hit.method; else delete n.method[id];
  delete n.place[id];
  if (place === 'oven') n.place[id] = s.ovens > 1 ? box : 'oven'; else if (place === 'air') n.place[id] = 'air';
  if ((place === 'slow' || place === 'air') && !s[place]) n[place] = 1;
  return n;
}
export const allDishes = s => [...DISHES.map(d => cooked(d, s)), ...s.custom.map(customDish)];
export const chosen = s => allDishes(s).filter(d => d.custom || s.dishes[d.id]);

export function weightOf(d, s) {
  if (!d.weight) return null;
  const w = d.weight;
  return s.weights[d.id] ?? Math.min(w.max, Math.max(w.min, Math.ceil(w.pp * portions(s) * 2) / 2));
}

// Roasting split into covered and uncovered time. The guide total comes from the weight.
export function foilTimes(d, i, s) {
  const st = d.steps[i], guide = s.times[`${d.key}.${i}`] ?? Math.ceil(d.weight.mins(weightOf(d, s)) / 5) * 5;
  return { guide, on: s.foilOn[d.key] ?? Math.max(0, guide - st.foil), off: s.foilOff[d.key] ?? Math.min(guide, st.foil) };
}

export function stepMinutes(d, i, s) {
  const st = d.steps[i];
  if (st.foil) { const f = foilTimes(d, i, s); return f.on + f.off; }
  const set = s.times[`${d.key}.${i}`];
  if (set != null) return set;
  if (st.m === 'weight') return Math.ceil(d.weight.mins(weightOf(d, s)) * (st.core === 'beef' ? BEEF[s.beef].time : 1) / 5) * 5;
  if (typeof st.m === 'function') return Math.ceil(st.m(weightOf(d, s)) / 5) * 5;
  if (st.k !== 'prep' || d.custom) return st.m;
  // Prep defaults are for 8 people. Part of the job is fixed, part grows with numbers.
  return Math.max(5, Math.round(st.m * (0.4 + 0.6 * portions(s) / 8) / 5) * 5);
}

export const canAhead = d => !!d.steps[0]?.nb;
export const isAhead = (d, s) => s.night && canAhead(d) && !s.nightOff[d.id];
// Move one dish's prep to the night before, or back to the day, leaving every other dish where it is.
export function setAhead(s, id, on) {
  const n = { ...s, nightOff: { ...s.nightOff } };
  if (on) {
    if (!s.night) n.nightOff = Object.fromEntries(allDishes(s).map(d => [d.id, true]));
    n.night = true; delete n.nightOff[id];
  } else {
    n.nightOff[id] = true;
    if (!chosen(n).some(d => isAhead(d, n))) { n.night = false; n.nightOff = {}; }
  }
  return n;
}

/* ---------- finding a free slot ---------- */

class Kitchen {
  constructor(s) {
    this.s = s;
    this.ovens = Array.from({ length: s.ovens }, () => []);
    this.hob = []; this.air = []; this.hands = []; this.help = []; this.slow = []; this.micro = [];
  }

  // Most of `list` in use at any moment between a and b.
  static peak(list, a, b) {
    const hit = list.filter(x => x.a < b && x.b > a);
    return Math.max(0, ...[a, ...hit.map(x => x.a)].filter(t => t >= a && t < b)
      .map(t => hit.reduce((n, x) => n + (x.a <= t && x.b > t ? x.u : 0), 0)));
  }

  // Everything sharing one unbroken stretch in an oven has to suit one temperature.
  static cluster(list, item) {
    const seen = [item]; let rest = list, grew = true;
    while (grew) {
      grew = false;
      const next = [];
      for (const x of rest) {
        if (seen.some(y => x.a < y.b && y.a < x.b)) { seen.push(x); grew = true; } else next.push(x);
      }
      rest = next;
    }
    return seen;
  }

  ovenFits(list, item) {
    if (Kitchen.peak(list, item.a, item.b) + item.u > OVEN_SPACE + 0.01) return false;
    const c = Kitchen.cluster(list, item);
    return Math.max(...c.map(x => x.t[0])) <= Math.min(...c.map(x => x.t[1]));
  }

  latest(end, ok) {
    for (let e = end; e > end - 1440; e -= GRID) if (ok(e)) return e;
    return null;
  }

  place(st, mins, end, d) {
    const p = portions(this.s);
    const done = (list, where, e, u, extra = {}) => {
      const x = { a: e - mins, b: e, u, ...extra };
      list.push(x);
      return { start: e - mins, end: e, where, slot: x };
    };
    if (st.k === 'rest' || mins === 0) return { start: end - mins, end, where: '' };
    if (st.k === 'prep') {
      const [list, n] = st.help && this.s.helpers ? [this.help, this.s.helpers] : [this.hands, this.s.cooks];
      const e = this.latest(end, e => Kitchen.peak(list, e - mins, e) < n);
      return e == null ? null : done(list, st.help ? 'Table' : 'Prep', e, 1);
    }
    if (st.k === 'hob') {
      const e = this.latest(end, e => Kitchen.peak(this.hob, e - mins, e) < this.s.rings);
      return e == null ? null : done(this.hob, 'Hob', e, 1);
    }
    if (st.k === 'slow') {
      const free = e => Kitchen.peak(this.slow, e - mins, e) < this.s.slow;
      let e = this.latest(end, free);
      // Nobody gets up at 3am to start a ham: put it in at 22:30 instead.
      if (e != null && st.overnight && e - mins > -90 && e - mins < 420) e = this.latest(mins - 90, free);
      return e == null ? null : done(this.slow, 'Slow cooker', e, 1);
    }
    if (st.k === 'micro') {
      const e = this.latest(end, e => Kitchen.peak(this.micro, e - mins, e) < 1);
      return e == null ? null : done(this.micro, 'Microwave', e, 1);
    }
    if (st.k === 'air') {
      const u = Math.ceil(p / st.fit), e = this.latest(end, e => Kitchen.peak(this.air, e - mins, e) + u <= this.s.air);
      return e == null ? null : { ...done(this.air, 'Air fryer', e, u), temp: st.temp, units: u };
    }
    const want = this.s.place[d.id], pin = Number(want?.[4] ?? -1), opts = [];
    if (st.af && this.s.air && !want?.startsWith('oven') && (want === 'air' || !st.af.manual)) {
      const u = Math.ceil(p / st.af.fit), saved = mins - (st.m === 'weight' ? mins : st.m);
      const m = Math.max(5, st.af.m + saved);
      if (u <= this.s.air) {
        const e = this.latest(end, e => Kitchen.peak(this.air, e - m, e) + u <= this.s.air);
        if (e != null) opts.push({ e, m, u, air: true });
      }
    }
    if (want !== 'air' || !opts.length) {
      const u = Math.min(OVEN_SPACE, st.u * Math.max(1, d.weight ? 1 : p / 8));
      this.ovens.forEach((list, i) => {
        if (pin >= 0 && pin < this.ovens.length && i !== pin) return;
        const e = this.latest(end, e => this.ovenFits(list, { a: e - mins - PREHEAT, b: e, u, t: st.t }));
        if (e != null) opts.push({ e, m: mins, u, i });
      });
    }
    if (!opts.length) return null;
    opts.sort((x, y) => y.e - x.e); // stable, so the air fryer wins ties
    const o = opts[0];
    if (o.air) {
      const x = { a: o.e - o.m, b: o.e, u: o.u };
      this.air.push(x);
      return { start: x.a, end: x.b, where: 'Air fryer', temp: st.af.t, units: o.u };
    }
    const slot = { a: o.e - o.m - PREHEAT, b: o.e, u: o.u, t: st.t, pref: st.t[2] };
    this.ovens[o.i].push(slot);
    return { start: o.e - o.m, end: o.e, where: this.s.ovens > 1 ? `Oven ${o.i + 1}` : 'Oven', oven: o.i, slot };
  }
}

// One temperature per stretch, as close as possible to what the biggest item wants.
function settle(ovens) {
  const runs = [];
  ovens.forEach((list, i) => {
    let left = [...list].sort((a, b) => a.a - b.a);
    while (left.length) {
      const c = Kitchen.cluster(left.slice(1), left[0]);
      const lo = Math.max(...c.map(x => x.t[0])), hi = Math.min(...c.map(x => x.t[1]));
      const big = c.reduce((m, x) => (x.u > m.u ? x : m));
      const temp = lo > hi ? big.pref : Math.min(hi, Math.max(lo, big.pref));
      c.forEach(x => { x.temp = temp; });
      runs.push({ oven: i, start: Math.min(...c.map(x => x.a)) + PREHEAT, end: Math.max(...c.map(x => x.b)), temp, clash: lo > hi });
      left = left.filter(x => !c.includes(x));
    }
  });
  return runs;
}

function run(chains, s, clearAt) {
  const kit = new Kitchen(s), steps = [], waits = [];
  let cost = 0, failed = false;
  // Two passes: cooking and last-minute jobs first, then prep that can fill whatever time is left.
  const work = chains.map(c => {
    const flexible = c.list.findIndex(({ st }) => st.k !== 'prep' || st.late);
    return { ...c, flexible: flexible < 0 ? c.list.length : flexible, next: c.deadline, after: null, stuck: false };
  });
  for (const pass of [1, 2]) for (const c of work) {
    const { d, list, flexible } = c;
    if (c.stuck) continue;
    let { next, after } = c;
    for (let i = (pass === 1 ? list.length : flexible) - 1; i >= (pass === 1 ? flexible : 0); i--) {
      const { st, idx, mins } = list[i];
      let end = next;
      if (st.k === 'prep' && !st.late && clearAt != null) end = Math.min(end, clearAt);
      const got = kit.place(st, mins, end, d);
      if (!got) { failed = true; cost += 1e6; waits.push({ d, st, wait: Infinity }); c.stuck = true; break; }
      const wait = next - got.end;
      const hold = st.hold ?? (st.k === 'prep' ? 600 : 15);
      if (st.k !== 'prep') cost += wait * 0.1;
      if (wait > hold) { cost += (wait - hold) * 10 + 50; waits.push({ d, st, wait }); }
      const foil = st.foil ? foilTimes(d, idx, s) : null;
      const note = !foil ? st.d : `${!foil.on ? 'No foil.' : !foil.off ? 'Keep it covered with foil throughout.' : `Cover loosely with foil for ${duration(foil.on)}, then uncover for the last ${duration(foil.off)}.`} ${st.d}`;
      const row = { ...got, foil, core: coreOf(st, s), dish: d, idx, k: st.k, name: st.n, note, help: !!st.help, setting: st.setting, mins: got.end - got.start, wait, stretch: st.stretch };
      // A rest starts the moment the thing comes out, so any slack becomes extra resting.
      if (after?.stretch) { after.start = got.end; after.mins = after.end - after.start; }
      steps.push(row);
      after = row; next = got.start;
    }
    Object.assign(c, { next, after });
  }
  const runs = settle(kit.ovens);
  for (const x of steps) if (x.oven != null) x.temp = x.slot.temp;
  steps.sort((a, b) => a.start - b.start || a.end - b.end);
  return { steps, runs, waits, cost, failed };
}

// Order matters when an oven is full, so if the obvious order hurts, try others.
function best(chains, s, clearAt) {
  const firm = c => {
    const cook = c.list.filter(x => COOKING.includes(x.st.k)).at(-1);
    return (c.d.weight ? 500 : 0) + (cook ? cook.st.hold ?? 15 : 900);
  };
  let order = [...chains].sort((a, b) => firm(a) - firm(b));
  let top = run(order, s, clearAt), seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 60 && top.waits.length; n++) {
    order = [...order];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]];
    }
    const r = run(order, s, clearAt);
    if (r.cost < top.cost) top = r;
  }
  return top;
}

/* ---------- jobs moved by hand ---------- */

// moves holds each moved job's start, relative to the main course (or to the start of the evening), so it
// still makes sense if dinner moves. The rest of the plan stays put and anything that no longer works is reported.
const refs = (s, main) => ({ d: main, n: toMin(s.nightStart) - 1440 });
const stepKey = (part, x) => `${part}.${x.dish.key}.${x.idx}`;

function applyMoves(plan, s, part, ref, due) {
  const moved = plan.steps.filter(x => s.moves[stepKey(part, x)] != null), trouble = [];
  if (!moved.length) return trouble;
  for (const x of moved) {
    const by = ref + s.moves[stepKey(part, x)] - x.start;
    x.start += by; x.end += by; x.moved = true;
    if (x.slot) { x.slot.a += by; x.slot.b += by; }
  }
  for (const d of new Set(plan.steps.map(x => x.dish))) {
    const own = plan.steps.filter(x => x.dish === d).sort((a, b) => a.idx - b.idx);
    own.forEach((x, i) => {
      const before = own[i - 1], next = own[i + 1];
      if (x.stretch && before) { x.start = before.end; x.end = Math.max(x.end, x.start); x.mins = x.end - x.start; }
      if (next && x.end > (next.stretch ? next.end : next.start)) trouble.push(`“${x.name}” now ends at ${hhmm(x.end)}, after “${next.name}” needs to start at ${hhmm(next.start)}.`);
      if (!next && due && x.end > due(d)) trouble.push(`“${x.name}” now ends at ${hhmm(x.end)}, which is too late for serving.`);
      x.wait = Math.max(0, (next ? next.start : due ? due(d) : x.end) - x.end);
    });
  }
  const ovens = Array.from({ length: s.ovens }, (_, i) => plan.steps.filter(x => x.oven === i).map(x => x.slot));
  plan.runs = settle(ovens);
  for (const x of plan.steps) if (x.oven != null) x.temp = x.slot.temp;
  const over = (list, room) => list.some(x => Kitchen.peak(list, x.a, x.b) > room + 0.01);
  const at = w => plan.steps.filter(x => x.where === w && x.slot).map(x => ({ a: x.start, b: x.end, u: x.slot.u }));
  ovens.forEach((list, i) => {
    const name = s.ovens > 1 ? `oven ${i + 1}` : 'the oven';
    if (over(list, OVEN_SPACE)) trouble.push(`There is more in ${name} at once than will fit.`);
    for (const q of plan.runs) if (q.oven === i && q.clash) trouble.push(`From ${hhmm(q.start)}, ${name} holds things that need different temperatures.`);
  });
  if (over(at('Hob'), s.rings)) trouble.push('There are more pans at once than hob rings.');
  if (over(at('Air fryer'), s.air)) trouble.push('There is more in the air fryer at once than will fit.');
  if (over(at('Slow cooker'), s.slow)) trouble.push('The slow cooker is needed for two things at once.');
  plan.steps.sort((a, b) => a.start - b.start || a.end - b.end);
  return trouble;
}

// Move a job to another place in a list. Prep swaps time slots with the prep it passes, so nobody is
// double-booked. Anything else takes the time of the job it lands next to. Another person's list just hands it over.
export function moveJob(s, p, key, list, to, person) {
  const all = [...p.night.events, ...p.day.events], job = all.find(e => e.key === key);
  const out = { moves: { ...s.moves }, after: { ...s.after }, whom: { ...s.whom } };
  if (!job?.step) return out;
  if (person != null && person !== job.who) { out.whom[key] = person; return out; }
  const from = list.findIndex(e => e.key === key), up = to < from;
  const passed = up ? list.slice(to, from) : list.slice(from + 1, to + 1);
  if (from < 0 || !passed.length) return out;
  const ref = refs(s, p.main), put = (e, t) => { out.moves[e.key] = t - ref[e.key[0]]; if (team(s) > 1) out.whom[e.key] = e.who; };
  const prep = job.kind === 'prep' ? passed.filter(e => e.kind === 'prep' && e.step && e.who === job.who) : [];
  if (prep.length) {
    for (const e of prep) put(e, e.t + (up ? job.mins : -job.mins));
    put(job, up ? prep[0].t : prep.at(-1).t + prep.at(-1).mins - job.mins);
  } else put(job, (up ? passed[0] : passed.at(-1)).t);
  if (up) delete out.after[key]; else out.after[key] = true;
  return out;
}

// The temperature to look for in the middle of the meat when a step ends.
export const coreOf = (st, s) => (st.core === 'beef' ? BEEF[s.beef].out : st.core);
export function meatTemps(p, s) {
  return p.dishes.flatMap(dish => {
    const st = dish.steps.filter(x => x.core).at(-1); if (!st) return [];
    const extra = st.core === 'beef' ? `${BEEF[s.beef].name}. It climbs to about ${BEEF[s.beef].eat}°C as it rests.` : st.core === 90 ? 'Safe from 75°C, but tender at about 90°C.' : '';
    return [{ dish, core: coreOf(st, s), probe: dish.probe, extra }];
  });
}

export const COOKING = ['oven', 'hob', 'slow', 'micro', 'air'];
export const heat = (x, s) => (x.temp ? degrees(x.temp, s) : x.setting || '');
export const degrees = (c, s) => (s.fan ? `${c}°C fan` : `${c + 20}°C`);

export function plan(s) {
  const dishes = chosen(s), sit = toMin(s.serve);
  const hasStarter = dishes.some(d => d.cat === 'starter');
  const main = sit + (hasStarter ? s.starterGap : 0), pud = main + s.pudGap;
  const deadline = d => (d.ends === 'after' ? (dishes.some(x => x.cat === 'pud') ? pud - 5 : main + 60) : d.ends ? main - d.ends : d.cat === 'starter' ? sit - 5 : d.cat === 'pud' ? pud - 5 : main - 5);
  const eve = [], day = [], stores = [];

  for (const d of dishes) {
    const ahead = isAhead(d, s), a = [], b = [];
    let open = ahead, last = null;
    d.steps.forEach((st, idx) => {
      if (st.onlyNb && !ahead) return;
      if (open && !st.nb) open = false;
      if (open) last = st;
      (open ? a : b).push({ st, idx, mins: stepMinutes(d, idx, s) });
    });
    if (a.length) { eve.push({ d, list: a, deadline: 0 }); stores.push({ dish: d, text: last.nb }); }
    if (b.length) day.push({ d, list: b, deadline: deadline(d) });
  }

  // Prep must also be clear before a starter, otherwise you would be peeling at the table.
  const clearAt = Math.min(main - CLEAR, sit - 15);
  const today = best(day, s, clearAt);
  const night = best(eve, s, null);
  if (night.steps.length) {
    const shift = toMin(s.nightStart) - 1440 - Math.min(...night.steps.map(x => x.start), ...night.runs.map(r => r.start - 15));
    for (const x of night.steps) { x.start += shift; x.end += shift; }
    for (const r of night.runs) { r.start += shift; r.end += shift; }
  }

  const ref = refs(s, main);
  const trouble = [...applyMoves(night, s, 'n', ref.n), ...applyMoves(today, s, 'd', ref.d, deadline)];
  const warnings = [...trouble];
  for (const { d, st, wait } of today.waits) {
    if (wait === Infinity) warnings.push(`There is no room to cook ${d.name.toLowerCase()} in this kitchen. Add an oven or drop a dish.`);
    else warnings.push(`${d.name}: “${st.n}” finishes ${duration(wait)} before it is needed. Keep it covered and warm, or free up some space.`);
  }
  for (const d of dishes) {
    const af = d.steps.find(x => x.af)?.af;
    if (af && s.place[d.id] === 'air' && Math.ceil(portions(s) / af.fit) > s.air) {
      warnings.push(`${d.name} for this many people needs ${Math.ceil(portions(s) / af.fit)} air fryer compartments, so it is in the oven instead.`);
    }
  }
  for (const d of dishes) if (d.missing) warnings.push(`${d.name} is set to “${d.missing}”, but there is no ${s.slow ? 'air fryer' : 'slow cooker'} in your kitchen, so the plan uses “${d.method}”.`);
  // Something put on before bed does not count as the start of the day.
  const first = Math.min(...today.steps.filter(x => x.start >= 0 || !x.dish.steps.some(y => y.overnight)).map(x => x.start), main);
  if (first < 360) warnings.push(`The day starts at ${hhmm(first)}${first < 0 ? ' the day before' : ''}. Doing prep the night before, eating later or adding a cook would help.`);
  const nightEnd = Math.max(...night.steps.map(x => x.end), -1440);
  if (nightEnd > -30) warnings.push(`Night-before prep runs until ${hhmm(nightEnd)}. Start earlier or move some dishes to the day.`);

  const thaw = [];
  if (s.frozen) for (const d of dishes) if (d.poultry) {
    // 12 hours per kg in a fridge, ready by 6pm the day before.
    thaw.push({ dish: d, at: -360 - Math.ceil(12 * weightOf(d, s)) * 60 });
  }
  const dayEvents = events(today, s, { sit, main, pud, dishes, hasStarter }), eveEvents = events(night, s), late = dayEvents.filter(e => e.t < 0);
  if (Object.keys(s.moves).length || Object.keys(s.whom).length) for (const list of [dayEvents, eveEvents]) {
    const prep = list.filter(e => e.kind === 'prep');
    prep.forEach((e, i) => { const x = prep.slice(i + 1).find(x => x.who === e.who && x.t < e.t + e.mins); if (x) warnings.push(`${team(s) > 1 ? personName(s, e.who) : 'The cook'} has “${e.text}” and “${x.text}” at the same time.`); });
  }
  return { due: deadline, dishes, sit, main, pud, hasStarter, hasPud: dishes.some(d => d.cat === 'pud'), first,
    day: { ...today, events: dayEvents.filter(e => e.t >= 0) },
    night: { ...night, events: [...eveEvents, ...late].sort((a, b) => a.t - b.t) }, stores, warnings, thaw };
}

// The running order: what someone actually does, at a time.
function events(p, s, meal) {
  const out = [];
  const add = (t, text, o = {}) => out.push({ t, text, where: '', note: '', kind: 'do', order: 5, ...o });
  p.runs.forEach(r => {
    const before = p.runs.filter(q => q.oven === r.oven && q.end <= r.start && r.start - q.end < 30).sort((a, b) => b.end - a.end)[0];
    const name = s.ovens > 1 ? `Oven ${r.oven + 1}` : 'Oven';
    if (before && before.temp === r.temp) return;
    const gap = before ? Math.min(15, r.start - before.end) : 15;
    add(r.start - gap, before ? `Turn the oven ${r.temp > before.temp ? 'up' : 'down'} to ${degrees(r.temp, s)}` : `Turn the oven on to ${degrees(r.temp, s)}`,
      { where: name, oven: r.oven, kind: 'oven', order: 3, key: `run.${r.oven}.${r.temp}.${Math.round(r.end)}` });
  });
  for (const x of p.steps) {
    const id = `${x.dish.key}.${x.idx}`;
    const cook = COOKING.includes(x.k);
    const where = x.where === 'Air fryer' ? `Air fryer (${x.units})` : x.where;
    // Resting starts as the meat comes out, so that is the moment to check it.
    const from = x.stretch && p.steps.find(y => y.dish === x.dish && y.idx === x.idx - 1 && y.core);
    const checkFirst = from ? `Check it has reached ${from.core}°C in the middle first. ` : '';
    add(x.start, x.name, { where, temp: heat(x, s), mins: x.mins, note: checkFirst + (x.note || ''), key: id, dish: x.dish, help: x.help, step: x, core: cook ? x.core : 0,
      kind: x.k === 'prep' ? 'prep' : x.k === 'rest' ? 'rest' : 'cook', big: cook || x.k === 'rest' });
    if (x.foil?.on && x.foil.off) add(x.end - x.foil.off, `Take the foil off the ${x.dish.name.toLowerCase().replace('whole ', '')}`,
      { where, mins: x.foil.off, note: 'Baste it, and let the skin and bacon crisp up. Put the foil back if it browns too fast.', key: id + '.foil', big: true, dish: x.dish, of: x });
    const follows = p.steps.some(y => y.dish === x.dish && y.idx > x.idx && y.start === x.end);
    if (cook && !follows) {
      // Things coming out of the same place together read best as one line.
      const same = out.find(e => e.kind === 'out' && e.t === x.end && e.where === where);
      if (same) same.items.push(x);
      else add(x.end, '', { where, kind: 'out', order: 1, key: `out.${where}.${id}`, big: true, items: [x] });
    }
  }
  if (meal) {
    const { sit, main, pud, dishes, hasStarter } = meal;
    if (dishes.some(d => ['main', 'trim', 'veg'].includes(d.cat))) {
      add(main - 15, 'Warm the plates and serving dishes', { key: 'plates', help: true });
      add(main - 5, 'Dish up', { key: 'dishup', order: 8, big: true });
    }
    if (hasStarter) add(sit, 'Serve the starter', { kind: 'serve', key: 'serve1', order: 9, big: true });
    add(main, hasStarter ? 'Serve the main course' : 'Christmas dinner is served', { kind: 'serve', key: 'serve2', order: 9, big: true });
    if (dishes.some(d => d.cat === 'pud')) add(pud, 'Serve pudding', { kind: 'serve', key: 'serve3', order: 9, big: true });
  }
  for (const e of out) if (e.items) {
    const names = e.items.map((x, i) => (i ? x.dish.name.toLowerCase() : x.dish.name));
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
    e.text = `${list} ${e.where === 'Hob' ? 'off the hob' : e.where === 'Slow cooker' ? 'out of the slow cooker' : 'out'}`;
    const hot = e.items.filter(x => x.core);
    if (hot.length) e.note = `Check the middle first: ${hot.map(x => `${x.dish.name.toLowerCase()} ${x.core}°C`).join(', ')}. `;
    if (e.items.some(x => x.wait >= 10)) e.note += 'Cover and keep warm.';
  }
  for (const e of out) {
    e.key = (meal ? 'd.' : 'n.') + e.key;
    if (s.moves[e.key] != null) e.order = s.after[e.key] ? 7 : 0;
  }
  out.sort((a, b) => a.t - b.t || a.order - b.order);
  assign(out, p.steps, s);
  return out;
}

// Give every job to someone. who: a cook's number, or -1 for all hands.
function assign(list, steps, s) {
  const n = team(s), busy = Array.from({ length: n }, () => []), load = Array(n).fill(0), quick = Array(n).fill(0), owner = {};
  // Helpers only ever get non-cooking jobs, and take all of those off the cooks.
  const able = e => [...busy.keys()].filter(i => (e.help && s.helpers ? i >= s.cooks : i < s.cooks));
  // Prep first: it ties someone up, and there is never more of it at once than there are cooks.
  const take = (e, who) => { busy[who].push([e.t, e.t + e.mins]); load[who] += e.mins; owner[e.dish.id] = who; e.who = who; e.step.who = who; };
  const pinned = e => (s.whom[e.key] < n ? s.whom[e.key] : null);
  const prep = list.filter(e => e.kind === 'prep');
  for (const e of prep) if (pinned(e) != null) take(e, pinned(e));
  for (const e of prep) if (pinned(e) == null) {
    const clash = i => busy[i].some(([a, b]) => a < e.t + e.mins && b > e.t) ? 1 : 0;
    take(e, able(e).sort((a, b) => clash(a) - clash(b) || load[a] - load[b] || a - b)[0]);
  }
  // Then the quick jobs, to whoever has free hands, ideally the person already on that dish.
  for (const e of list.filter(e => e.kind !== 'prep')) {
    if (e.kind === 'serve' || e.key.endsWith('.dishup')) { e.who = -1; continue; }
    const dish = (e.dish || e.items?.[0].dish)?.id;
    const score = i => (busy[i].some(([a, b]) => a < e.t && b > e.t) ? 100 : 0) + (owner[dish] === i ? 0 : 1.5) + quick[i] * 0.5;
    const who = pinned(e) ?? able(e).sort((a, b) => score(a) - score(b) || a - b)[0];
    quick[who] += 1; e.who = who; if (dish && owner[dish] == null) owner[dish] = who;
  }
}
// What to do now: the first unticked job that is not snoozed. If only snoozed jobs are left, the one due back first.
export function nextJob(events, s, now) {
  const left = events.filter(e => !s.done[e.key]);
  return left.find(e => !(s.snooze[e.key] > now)) || left.sort((a, b) => s.snooze[a.key] - s.snooze[b.key])[0];
}
export const jobsFor = (events, who) => events.filter(e => e.who === who || e.who === -1);

/* ---------- shopping ---------- */

export function amount(q, unit) {
  if (!q) return '';
  if (unit === 'kg') return `${+q.toFixed(1)} kg`;
  if (unit === 'g' || unit === 'ml') {
    const step = q < 100 ? 25 : 50, r = Math.ceil(q / step - 1e-6) * step;
    return r >= 1000 ? `${+(r / 1000).toFixed(2)} ${unit === 'g' ? 'kg' : 'litres'}` : `${r} ${unit}`;
  }
  const r = Math.ceil(q - 1e-6);
  return unit ? `${r} ${r === 1 && unit !== 'tbsp' ? unit.replace(/s$/, '') : unit}` : String(r);
}

export function shopping(s) {
  const p = portions(s), people = s.adults + s.kids, map = new Map();
  for (const d of chosen(s)) for (const line of d.ing) {
    const [name, per, unit, aisle] = line.split('|');
    const q = per === 'W' ? weightOf(d, s) : Number(per) * (d.cat === 'table' ? people : p);
    const key = `${name.toLowerCase()}|${unit}`;
    const it = map.get(key) || { key, name, unit, aisle, q: 0, dishes: [] };
    it.q += q; it.dishes.push(d.name); map.set(key, it);
  }
  s.extras.forEach(x => map.set('x|' + x, { key: 'x|' + x, name: x, unit: '', aisle: 'own', q: 0, dishes: [], extra: true }));
  const items = [...map.values()].map(i => ({ ...i, amount: amount(i.q, i.unit) }));
  return Object.entries(AISLES).map(([id, title]) => ({ id, title,
    items: items.filter(i => i.aisle === id).sort((a, b) => a.name.localeCompare(b.name)) })).filter(g => g.items.length);
}

/* ---------- saved files ---------- */

export const toFile = s => JSON.stringify({ app: 'christmas-dinner', version: 1, plan: s }, null, 2);
// Opening last year's plan keeps the menu, kitchen and timings but starts the day afresh.
export function fromFile(text, now = new Date()) {
  const raw = JSON.parse(text);
  if (raw?.app !== 'christmas-dinner' || !raw.plan) throw new Error('not a saved plan');
  const s = clean(raw.plan), old = new Date(`${s.date}T23:59`) < now;
  return old ? { plan: { ...s, date: christmas(now), done: {}, at: {}, snooze: {}, have: {} }, old } : { plan: s, old };
}

/* ---------- share links ---------- */

export function encode(s) {
  const { done, have, snooze, at, ...rest } = s;
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(rest))))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
export function decode(text) {
  const bin = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))));
}
