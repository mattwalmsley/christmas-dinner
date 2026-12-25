import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, plan, shopping, clean, encode, decode, hhmm, amount, christmas, OVEN_SPACE, allDishes, nextJob, moveJob, toFile, fromFile, placesFor, putIn, setAhead, meatTemps, jobsFor, team, personName } from '../js/plan.js';
import { DISHES } from '../js/data.js';

const find = (p, name) => p.day.steps.find(x => x.name === name);
const everything = s => ({ ...s, dishes: Object.fromEntries(DISHES.map(d => [d.id, true])) });

function check(p, s) {
  for (const part of [p.day, p.night]) {
    const all = part.steps;
    for (const t of new Set(all.map(x => x.start))) {
      const now = all.filter(x => x.start <= t && x.end > t);
      assert.ok(now.filter(x => x.k === 'prep' && !(x.help && s.helpers)).length <= s.cooks, `too many cooks at ${hhmm(t)}`);
      assert.ok(now.filter(x => x.k === 'slow').length <= s.slow, 'slow cooker overfull');
      assert.ok(now.filter(x => x.k === 'hob').length <= s.rings, `too many rings at ${hhmm(t)}`);
      assert.ok(now.filter(x => x.where === 'Air fryer').reduce((n, x) => n + x.units, 0) <= s.air, 'air fryer overfull');
      for (let o = 0; o < s.ovens; o++) {
        const here = now.filter(x => x.oven === o);
        assert.ok(here.reduce((n, x) => n + x.slot.u, 0) <= OVEN_SPACE + 0.01, `oven overfull at ${hhmm(t)}`);
        assert.ok(new Set(here.map(x => x.temp)).size <= 1, 'two temperatures in one oven');
      }
    }
    for (const x of all) {
      if (x.slot?.t) assert.ok(x.temp >= x.slot.t[0] && x.temp <= x.slot.t[1], `${x.name} at wrong temperature`);
      for (const y of all) if (x.dish === y.dish && x.idx < y.idx) assert.ok(x.end <= y.start, `${x.name} overlaps ${y.name}`);
    }
  }
}

test('matches the family running order for a 13:45 dinner', () => {
  const p = plan({ ...defaults(), serve: '13:45' });
  assert.equal(hhmm(find(p, 'Roast the turkey').end), '12:45');
  assert.equal(hhmm(find(p, 'Boil the potatoes').start), '12:15');
  assert.equal(hhmm(find(p, 'Roast the potatoes').start), '12:50');
  assert.deepEqual(p.warnings, []);
});

test('limits hold across many kitchens', () => {
  for (const base of [defaults(), everything(defaults())])
    for (const adults of [2, 8, 14]) for (const ovens of [1, 2, 3]) for (const air of [0, 2, 4])
      for (const [rings, cooks] of [[1, 1], [4, 2], [8, 4]]) for (const night of [false, true]) {
        const s = { ...base, adults, ovens, air, rings, cooks, night };
        check(plan(s), s);
      }
});

test('night before moves prep off the day', () => {
  const s = defaults(), a = plan(s), b = plan({ ...s, night: true });
  assert.equal(a.night.steps.length, 0);
  assert.ok(b.night.steps.some(x => x.name.includes('stuffing balls')));
  assert.ok(!b.day.steps.some(x => x.name === 'Make and roll the stuffing balls'));
  assert.ok(b.first >= a.first);
  assert.equal(Math.min(...b.night.events.map(e => e.t)), 18 * 60 - 1440);
  const c = plan({ ...s, night: true, nightOff: { stuffing: true } });
  assert.ok(c.day.steps.some(x => x.name === 'Make and roll the stuffing balls'));
});

test('reheating only appears when made ahead', () => {
  const s = everything(defaults());
  assert.ok(!find(plan(s), 'Reheat the red cabbage'));
  assert.ok(find(plan({ ...s, night: true }), 'Reheat the red cabbage'));
});

test('custom times and weights are used', () => {
  const s = { ...defaults(), times: { 'pigs.0': 40 }, weights: { turkey: 5 } };
  const p = plan(s);
  assert.equal(find(p, 'Roll the sausages in bacon').mins, 40);
  assert.equal(find(p, 'Roast the turkey').mins, 190);
});

test('shopping merges the same item across dishes', () => {
  const items = shopping(defaults()).flatMap(g => g.items);
  const bacon = items.filter(i => i.name === 'Smoked streaky bacon');
  assert.equal(bacon.length, 1);
  assert.equal(bacon[0].dishes.length, 4);
  assert.equal(new Set(items.map(i => i.key)).size, items.length);
  assert.equal(amount(2000, 'g'), '2 kg');
  assert.equal(amount(0.4, 'cloves'), '1 clove');
});

test('ingredient names and units are consistent', () => {
  const seen = {};
  for (const d of DISHES) for (const l of [...d.ing, ...(d.methods || []).flatMap(m => m.ing || [])]) {
    const [n, q, u, a] = l.split('|');
    assert.ok(a && (q === 'W' || Number.isFinite(+q)), l);
    if (seen[n]) assert.equal(seen[n], u + a, `${n} differs between dishes`);
    seen[n] = u + a;
  }
});

test('share links survive a round trip and bad input is cleaned', () => {
  const s = { ...defaults(), custom: clean({ custom: [{ name: 'Crème brûlée 🎄', where: 'oven', cook: 30, course: 'pud' }] }).custom };
  assert.deepEqual(decode(encode(s)), s);
  const bad = clean({ ovens: 99, serve: '<b>', times: { 'pigs.0': 'x' }, custom: [{ id: '"><script>', name: 'x' }], date: '2026-99-99' });
  assert.equal(bad.ovens, 3); assert.equal(bad.serve, '13:45');
  assert.deepEqual(bad.times, {}); assert.equal(bad.custom[0].id, 'c0');
  assert.equal(bad.date, christmas());
  assert.deepEqual(clean({ recipes: { a: 'javascript:alert(1)', b: 'https://example.com/x' } }).recipes, { b: 'https://example.com/x' });
});

test('custom dishes are scheduled, and an empty menu does not break', () => {
  const s = clean({ dishes: {}, custom: [{ id: 'c1', name: 'Dal', prep: 10, cook: 30, where: 'hob' }] });
  assert.equal(plan(s).day.steps.length, 2);
  assert.ok(plan({ ...s, custom: [] }).day.events.length);
  assert.equal(allDishes(s).at(-1).name, 'Dal');
});

test('every job has a person, and nobody preps two things at once', () => {
  for (const cooks of [1, 2, 3, 4]) for (const helpers of [0, 1, 2]) for (const night of [false, true]) {
    const s = { ...everything(defaults()), cooks, helpers, night, ovens: 2 }, p = plan(s);
    for (const part of [p.day, p.night]) {
      const seen = new Set();
      for (let i = 0; i < team(s); i++) {
        const mine = jobsFor(part.events, i), prep = mine.filter(e => e.kind === 'prep');
        mine.forEach(e => seen.add(e.key));
        prep.slice(1).forEach((e, n) => assert.ok(prep[n].t + prep[n].mins <= e.t, `cook ${i} is double-booked at ${hhmm(e.t)}`));
        if (part.events.length) if (i < cooks) assert.ok(prep.length, `cook ${i} has nothing to do`);
      }
      assert.equal(seen.size, part.events.length);
      part.steps.filter(x => x.k === 'prep').forEach(x => assert.ok(x.who >= 0));
    }
  }
});

test('helpers get the non-cooking jobs and nothing else', () => {
  const s = clean({ ...defaults(), dishes: { ...defaults().dishes, drinks: true, tidy: true, clear: true }, cooks: 2, helpers: 1, names: ['Matt'], helperNames: ['Gran'] });
  const p = plan(s), helped = p.day.events.filter(e => e.who === 2), names = helped.map(e => e.text);
  assert.ok(helped.every(e => e.help));
  assert.ok(p.day.events.filter(e => e.help).every(e => e.who === 2));
  for (const n of ['Lay the table', 'Warm the plates and serving dishes', 'Open and pour the drinks']) assert.ok(names.includes(n), n);
  assert.equal(p.day.steps.find(x => x.dish.id === 'clear').end, p.main + 60);
  assert.deepEqual([0, 1, 2].map(i => personName(s, i)), ['Matt', 'Cook 2', 'Gran']);
  assert.ok(plan({ ...s, helpers: 0 }).day.events.every(e => e.who < 2));
});

test('turkey foil times default sensibly and can be changed', () => {
  const s = defaults(), p = plan(s), off = q => q.day.events.find(e => e.text === 'Take the foil off the turkey');
  assert.equal(find(p, 'Roast the turkey').mins, 170);
  assert.equal(hhmm(off(p).t), '12:05');
  const q = plan(clean({ ...s, foilOn: { turkey: 120 }, foilOff: { turkey: 60 } }));
  assert.equal(find(q, 'Roast the turkey').mins, 180);
  assert.equal(hhmm(off(q).t), '11:45');
  assert.ok(!off(plan({ ...s, foilOff: { turkey: 0 } })));
  assert.equal(find(plan({ ...s, times: { 'turkey.2': 200 } }), 'Roast the turkey').mins, 200);
});

test('every cooking method can be planned within the limits', () => {
  for (const d of DISHES.filter(d => d.methods)) for (const m of d.methods) for (const night of [false, true]) {
    const s = { ...defaults(), dishes: { ...defaults().dishes, [d.id]: true }, method: { [d.id]: m.id }, slow: 1, air: 2, ovens: 2, night };
    const p = plan(s); check(p, s);
    const used = [...p.day.steps, ...p.night.steps].filter(x => x.dish.id === d.id);
    assert.equal(used.some(x => x.k === 'slow'), m.needs === 'slow', `${d.id} ${m.id}`);
    assert.ok(p.day.events.every(e => e.t >= 0) && p.night.events.every(e => e.t < 0), `${d.id} ${m.id} is on the wrong day`);
    assert.equal(new Set([...p.day.events, ...p.night.events].map(e => e.key)).size, p.day.events.length + p.night.events.length);
  }
});

test('slow cooked ham: high is a morning start, low goes in the night before', () => {
  const s = { ...defaults(), dishes: { ...defaults().dishes, ham: true }, slow: 1 };
  const at = p => [...p.night.events, ...p.day.events].find(e => e.text === 'Slow cook the ham').t;
  const high = plan({ ...s, method: { ham: 'high' } }), low = plan({ ...s, method: { ham: 'low' } });
  assert.ok(at(high) > 360 && at(high) < 720);
  assert.equal(hhmm(at(low)), '22:30');
  assert.ok(low.first > 360);
  assert.ok(plan({ ...s, slow: 0, method: { ham: 'high' } }).warnings.some(w => w.includes('no slow cooker')));
});

test('snoozing shows the job after, and brings the snoozed one back', () => {
  const s = { ...defaults(), snooze: {} }, ev = plan(s).day.events, [a, b] = ev;
  assert.equal(nextJob(ev, s, 1000).key, a.key);
  s.snooze[a.key] = 2000;
  assert.equal(nextJob(ev, s, 1000).key, b.key);
  assert.equal(nextJob(ev, s, 2000).key, a.key);
  const two = [a, b]; s.snooze[b.key] = 1500;
  assert.equal(nextJob(two, s, 1000).key, b.key);
  assert.equal(nextJob([], s, 1000), undefined);
});

test('moving prep swaps slots without double-booking', () => {
  const s = defaults(), p = plan(s), ev = p.day.events, name = 'Roll the sausages in bacon';
  const from = ev.findIndex(e => e.text === name), to = ev.findIndex(e => e.text === 'Lay the table');
  const s2 = clean({ ...s, ...moveJob(s, p, ev[from].key, ev, to) }), q = plan(s2);
  assert.equal(q.day.events.find(e => e.text === name).t, ev[to].t);
  assert.deepEqual(q.warnings, []); check(q, s2);
  // Moving dinner takes the moved job with it.
  assert.equal(plan({ ...s2, serve: '14:45' }).day.events.find(e => e.text === name).t, ev[to].t + 60);
  // And back down again.
  const list = q.day.events, a = list.findIndex(e => e.text === name), b = list.findIndex(e => e.text === 'Chop the gravy veg');
  const s3 = clean({ ...s2, ...moveJob(s2, q, list[a].key, list, b) }); check(plan(s3), s3);
});

test('moving a cooking job moves its finish, and broken plans are reported', () => {
  const s = defaults(), p = plan(s), ev = p.day.events, go = (text, target) => {
    const s2 = clean({ ...s, ...moveJob(s, p, ev.find(e => e.text === text).key, ev, ev.findIndex(e => e.text === target)) }); return plan(s2);
  };
  const early = go('Cook the pigs in blankets', 'Roast the potatoes');
  assert.equal(hhmm(find(early, 'Cook the pigs in blankets').start), '12:50');
  assert.ok(early.day.events.some(e => e.kind === 'out' && hhmm(e.t) === '13:15' && e.text.startsWith('Pigs')));
  assert.ok(go('Peel and halve the potatoes', 'Slice the quick carrots thinly').warnings.length === 0);
  assert.ok(go('Boil the potatoes', 'Christmas dinner is served').warnings.some(w => w.includes('Boil the potatoes')));
  assert.ok(go('Cook the pigs in blankets', 'Roll the prunes in bacon').warnings.length > 0);
});

test('jobs can be handed to someone else', () => {
  const s = { ...defaults(), cooks: 2, helpers: 1 }, p = plan(s), job = p.day.events.find(e => e.kind === 'prep' && e.who === 0);
  const q = plan(clean({ ...s, ...moveJob(s, p, job.key, jobsFor(p.day.events, 2), 0, 2) }));
  assert.equal(q.day.events.find(e => e.key === job.key).who, 2);
  assert.doesNotThrow(() => plan(clean({ ...s, cooks: 1, helpers: 0, whom: { [job.key]: 2 } })));
});

test('a saved file restores everything, and old plans roll forward', () => {
  const s = clean({ ...defaults(), date: '2026-12-25', done: { 'd.turkey.0': true }, have: { 'butter|g': true }, moves: { 'd.pigs.0': -200 }, method: { ham: 'high' }, names: ['Matt'] });
  const same = fromFile(toFile(s), new Date('2026-12-25T12:00'));
  assert.deepEqual(same.plan, s); assert.equal(same.old, false);
  const next = fromFile(toFile(s), new Date('2027-11-01T12:00')).plan;
  assert.equal(next.date, '2027-12-25'); assert.deepEqual(next.done, {}); assert.deepEqual(next.moves, s.moves);
  for (const bad of ['{}', 'hello', '{"app":"other","plan":{}}', 'null']) assert.throws(() => fromFile(bad));
});

test('a microwaved pudding takes minutes and frees the hob', () => {
  const s = { ...defaults(), dishes: { ...defaults().dishes, xmaspud: true } }, hob = plan(s);
  const p = plan({ ...s, method: { xmaspud: 'micro' } }), x = find(p, 'Microwave the Christmas pudding');
  assert.equal(p.pud - x.start, 15);
  assert.ok(hob.day.steps.some(y => y.name === 'Steam the Christmas pudding' && y.mins === 120));
  assert.ok(!p.day.steps.some(y => y.k === 'hob' && y.dish.id === 'xmaspud'));
  assert.deepEqual(p.warnings, []);
});

test('a dish can go in any place it has timings for', () => {
  const base = everything(defaults());
  for (const d of DISHES) for (const o of placesFor(d.id, base)) {
    const s = clean(putIn({ ...base, dishes: { [d.id]: true }, adults: 4, ovens: 2, air: 4 }, d.id, o.place === 'oven' ? 'oven1' : o.place)), p = plan(s);
    const where = { oven: 'Oven 2', hob: 'Hob', air: 'Air fryer', slow: 'Slow cooker', micro: 'Microwave' }[o.place];
    assert.ok(p.day.steps.some(x => x.where === where), `${d.id} is not in ${where}`);
    check(p, s);
  }
  const s = putIn(defaults(), 'ham', 'slow');
  assert.equal(s.slow, 1); assert.equal(s.method.ham, 'high');
  assert.equal(putIn(defaults(), 'turkey', 'micro'), null);
  assert.deepEqual(putIn(putIn(defaults(), 'sprouts', 'air'), 'sprouts', 'hob').method, {});
});

test('one dish can move to the night before on its own, and back', () => {
  const s = defaults(), a = clean(setAhead(s, 'pigs', true)), p = plan(a);
  assert.deepEqual([...new Set(p.night.steps.map(x => x.dish.id))], ['pigs']);
  assert.ok(!p.day.steps.some(x => x.name === 'Roll the sausages in bacon'));
  const b = setAhead(setAhead(a, 'gravy', true), 'pigs', false);
  assert.deepEqual([...new Set(plan(b).night.steps.map(x => x.dish.id))], ['gravy']);
  const c = setAhead(b, 'gravy', false);
  assert.equal(c.night, false); assert.deepEqual(plan(c).day.events.map(e => e.key), plan(s).day.events.map(e => e.key));
});

test('every meat has a target temperature, whatever the method', () => {
  for (const id of ['turkey', 'crown', 'beef', 'ham', 'pigs', 'meatballs']) {
    const d = DISHES.find(x => x.id === id);
    for (const m of ['', ...(d.methods || []).map(x => x.id)]) {
      const s = { ...defaults(), dishes: { [id]: true }, method: { [id]: m }, slow: 1, air: 2 }, [t] = meatTemps(plan(s), s);
      assert.ok(t.core >= (id === 'beef' ? 50 : 75) && t.probe, `${id} ${m}`);
    }
  }
  const s = { ...defaults(), dishes: { beef: true } }, rare = { ...s, beef: 'rare' };
  assert.equal(meatTemps(plan(rare), rare)[0].core, 50);
  assert.ok(find(plan(rare), 'Roast the beef').mins < find(plan(s), 'Roast the beef').mins);
  assert.ok(plan(defaults()).day.events.find(e => e.text === 'Turkey out, rest under foil').note.startsWith('Check it has reached 75°C'));
  assert.ok(plan(defaults()).day.events.some(e => e.kind === 'out' && e.note.includes('sausage meat balls 75°C')));
});
