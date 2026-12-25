import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, clean, plan, hhmm } from '../js/plan.js';
import { progress, implied, putBack } from '../js/progress.js';

const base = { ...defaults(), date: '2026-12-25' };
const at = t => +new Date(`2026-12-25T${t}:00`);
const p0 = plan(base), ev = p0.day.events, key = text => ev.find(e => e.text === text).key;
const doneBy = t => Object.fromEntries(ev.filter(e => hhmm(e.t) <= t && hhmm(e.t + (e.kind === 'prep' ? e.mins : 0)) <= t).map(e => [e.key, true]));

test('quiet before the start and when finished', () => {
  assert.equal(progress(p0, base, at('07:00')), null);
  assert.equal(progress(p0, { ...base, done: Object.fromEntries(ev.map(e => [e.key, true])) }, at('13:00')), null);
});

test('on track all day when everything due is ticked', () => {
  for (const t of ['08:45', '09:00', '10:20', '11:00', '11:40', '12:20', '12:40', '13:00', '13:30']) {
    const g = progress(p0, { ...base, done: doneBy(t) }, at(t));
    assert.equal(g.late, 0, t); assert.equal(g.due.length, 0, t);
  }
});

test('ticking a batch late does not make dinner late', () => {
  const now = at('12:00'), done = doneBy('12:00'), together = Object.fromEntries(Object.keys(done).map((k, i) => [k, now - i * 2000]));
  const before = progress(p0, base, now), after = progress(p0, { ...base, done, at: together }, now);
  assert.ok(before.due.length > 10 && before.late > 0);
  assert.equal(after.due.length, 0); assert.equal(after.late, 0); assert.deepEqual(after.guesses, []);
});

test('a lone late start is believed, and can be corrected', () => {
  const done = doneBy('13:05'), k = key('Roast the potatoes'), s = { ...base, done, at: { [k]: at('13:05') } };
  const g = progress(p0, s, at('13:06'));
  assert.equal(g.guesses[0].key, k); assert.equal(g.late, 15); assert.equal(g.cause.id, 'potatoes');
  assert.equal(progress(p0, { ...s, at: {} }, at('13:06')).late, 0);
});

test('a missed prep job with slack does not move dinner', () => {
  const done = doneBy('10:20'); delete done[key('Roll the prunes in bacon')];
  const g = progress(p0, { ...base, done }, at('10:20'));
  assert.equal(g.due.length, 1); assert.equal(g.late, 0);
});

test('a later step implies the earlier ones', () => {
  const got = implied(p0, key('Roast the potatoes'));
  for (const t of ['Peel and halve the potatoes', 'Boil the potatoes', 'Drain, shake and leave potatoes to steam dry']) assert.ok(got.includes(key(t)), t);
  assert.ok(!got.includes(key('Roll the prunes in bacon')) && !got.includes(key('Carve the turkey')));
  assert.ok(implied(p0, key('Turkey out, rest under foil')).includes(key('Take the foil off the turkey')));
  assert.ok(implied(p0, key('Roast the turkey')).some(k => k.includes('run.')));
  assert.deepEqual(implied(p0, key('Lay the table')), []);
});

test('putting dinner back leaves the turkey where it is and moves what has not started', () => {
  const s = { ...base, done: doneBy('12:10') }, q = plan(clean(putBack(p0, s, 15)));
  const f = (p, n) => p.day.steps.find(x => x.name === n);
  assert.equal(hhmm(q.sit), '14:00');
  assert.equal(f(q, 'Roast the turkey').end, f(p0, 'Roast the turkey').end);
  assert.equal(f(q, 'Roast the potatoes').start, f(p0, 'Roast the potatoes').start + 15);
  assert.equal(f(q, 'Turkey out, rest under foil').mins, f(p0, 'Turkey out, rest under foil').mins + 15);
  assert.deepEqual(q.warnings, []);
});
