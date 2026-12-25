// Works out how the day is really going from what has been ticked. No DOM.
//
// People often do several jobs and then tick them all at once, so:
//  - an unticked job is a question, never proof of being behind
//  - ticking a later step means the earlier steps of that dish must be done
//  - ticks that arrive together say nothing about when the jobs happened, so those are taken as on time
//  - a job started late and ticked by itself is taken as started when it was ticked, and can be corrected
import { COOKING, stepMinutes } from './plan.js';

const GRACE = 3;            // minutes before an unticked job counts as due
const LATE = 6;             // how late a lone tick must be before it is taken as a late start
const TOGETHER = 3 * 60000; // ticks this close together are one batch

export const minuteNow = (s, now) => (now - new Date(`${s.date}T00:00`)) / 60000;
const every = p => [...p.night.events, ...p.day.events];
const finish = e => e.t + (e.kind === 'prep' ? e.mins : 0);

// Everything that must already be done if this job is done.
export function implied(p, key) {
  const all = every(p), me = all.find(e => e.key === key); if (!me) return [];
  const mine = me.items ? me.items.map(x => ({ dish: x.dish, idx: x.idx + 0.5 })) : me.dish ? [{ dish: me.dish, idx: me.step ? me.step.idx : me.of?.idx + 0.2 }] : [];
  const before = (dish, idx) => mine.some(m => m.dish === dish && idx < m.idx);
  const out = all.filter(e => e !== me && (e.items ? e.items.every(x => before(x.dish, x.idx + 0.5)) : e.dish && before(e.dish, e.step ? e.step.idx : e.of?.idx + 0.2)));
  // Something in the oven means the oven was turned on.
  const ovens = [...out, me].flatMap(e => (e.step?.oven != null ? [e.step] : []));
  return [...out, ...all.filter(e => e.kind === 'oven' && ovens.some(x => x.oven === e.oven && e.t <= x.start))].map(e => e.key);
}

export function progress(p, s, clock) {
  const now = minuteNow(s, clock), all = every(p); if (!all.length) return null;
  const end = Math.max(...all.map(finish));
  if (now < all[0].t || now > end + 60 || all.every(e => s.done[e.key])) return null;
  const due = all.filter(e => !s.done[e.key] && !(s.snooze[e.key] > clock) && finish(e) + GRACE <= now);
  const early = all.filter(e => s.done[e.key] && e.t > now && e.kind === 'prep');

  const ticks = Object.values(s.at), alone = k => s.at[k] && ticks.filter(t => Math.abs(t - s.at[k]) < TOGETHER).length === 1;
  const steps = [...p.night.steps, ...p.day.steps], keyOf = x => all.find(e => e.step === x)?.key;
  const finished = x => all.some(e => e.kind === 'out' && e.items.includes(x) && s.done[e.key]);
  const ready = new Map(), busy = {}, guesses = [];
  // Someone catching up does the most urgent job first, so prep goes in order of when it is needed.
  const needed = x => x.end + (Number.isFinite(x.wait) ? x.wait : 0);
  const gap = (who, from, mins) => {
    const list = (busy[who] ||= []).sort((a, b) => a[0] - b[0]);
    for (const [a, b] of list) { if (a >= from + mins) break; from = Math.max(from, b); }
    list.push([from, from + mins]); return from;
  };

  // Run the rest of the day forward from now, using up any slack before moving dinner.
  for (const x of [...steps].sort((a, b) => needed(a) - needed(b) || a.start - b.start || a.idx - b.idx)) {
    const key = keyOf(x), base = Math.min(x.mins, stepMinutes(x.dish, x.idx, s)), was = ready.get(x.dish) ?? -Infinity;
    const laterDone = steps.some(y => y.dish === x.dish && y.idx > x.idx && s.done[keyOf(y)]);
    if (laterDone) continue;
    if (s.done[key]) {
      if (x.k === 'prep' || finished(x)) { ready.set(x.dish, Math.min(x.end, now)); continue; }
      let from = x.start;
      if (alone(key) && minuteNow(s, s.at[key]) > x.start + LATE) {
        from = minuteNow(s, s.at[key]);
        if (COOKING.includes(x.k) && from + base > now) guesses.push({ key, name: x.name, at: from });
      }
      ready.set(x.dish, from + base); continue;
    }
    let from = Math.max(x.start, now, was);
    if (x.k === 'prep') from = gap(x.who, from, base);
    // A job that is simply under way right now is not late.
    if (x.start <= now && x.end + GRACE > now && !due.some(e => e.dish === x.dish) && was <= x.start) from = x.start;
    ready.set(x.dish, from + base);
  }
  let late = 0, cause = null;
  for (const [d, t] of ready) {
    if (d.cat === 'pud' || d.cat === 'table') continue;
    const by = t - p.due(d); if (by > late) { late = by; cause = d; }
  }
  late = late < 3 ? 0 : Math.ceil(late / 5) * 5;
  return { now, due, late, cause, guesses, serve: p.sit + late, ahead: due.length ? 0 : early.reduce((n, e) => n + e.mins, 0) };
}

// Put dinner back, but leave what has already started exactly where it was.
export function putBack(p, s, by) {
  const at = p.sit + by, moves = { ...s.moves };
  for (const e of p.day.events) if (e.step && s.done[e.key]) moves[e.key] = e.step.start - (p.main + by);
  return { ...s, moves, serve: `${String(Math.floor(at / 60) % 24).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}` };
}
