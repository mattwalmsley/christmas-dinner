import { CATEGORIES, DISHES, BEEF } from './data.js';
import { defaults, clean, webLink, plan, shopping, portions, allDishes, chosen, weightOf, stepMinutes, foilTimes, canAhead, hhmm, duration, heat, amount, encode, decode, personName, team, jobsFor, nextJob, moveJob, toFile, fromFile, homeStep, placesFor, putIn, isAhead, setAhead, meatTemps } from './plan.js';
import { progress, implied, putBack } from './progress.js';
import * as fun from './fun.js';
import { SHEETS, esc, people, longDate, when } from './sheets.js';

const KEY = 'christmas-dinner';
const $ = q => document.querySelector(q);
const TABS = [['menu', 'Menu'], ['shop', 'Shopping'], ['kitchen', 'Kitchen'], ['plan', 'Plan'], ['print', 'Print']];
const DOTS = '<svg class="dots" viewBox="0 0 16 24" width="16" height="24" fill="currentColor" aria-hidden="true"><path d="M3 4h3v3H3zM10 4h3v3h-3zM3 10.5h3v3H3zM10 10.5h3v3h-3zM3 17h3v3H3zM10 17h3v3h-3z"/></svg>';
const PRINTER = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M7 8V3h10v5M7 17H3V8h18v9h-4M7 14h10v7H7z"/></svg>';
let S = load(), tab = 'menu', openDish = null, wake = null;
let picked = new Set(['shopping', 'wall', 'run', 'people', 'night']), bigType = false, follow = false;

function load() {
  const m = location.hash.match(/^#plan=([\w-]+)$/);
  if (m) {
    history.replaceState(null, '', location.pathname + location.search);
    try {
      const shared = decode(m[1]);
      let mine = null; try { mine = localStorage.getItem(KEY); } catch {}
      if (!mine || confirm('Open this shared plan? It replaces the one saved on this device.')) return shared;
    } catch { setTimeout(() => toast('That shared link is not complete. Ask for it again.')); }
  }
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return defaults(); }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private browsing: carry on unsaved */ } }

/* ---------- small pieces ---------- */
const check = (act, id, on, label, sub = '', uid = '') => `<label class="check"><input type="checkbox" id="${esc(act + '-' + id + uid)}" data-act="${act}" data-id="${esc(id)}" ${on ? 'checked' : ''}><span class="mark"></span><span class="lbl">${label}${sub ? `<small>${sub}</small>` : ''}</span></label>`;
const stepper = (key, label, lo, hi, sub = '') => `<div class="field"><span id="l-${key}">${label}${sub ? `<small>${sub}</small>` : ''}</span><div class="stepper" role="group" aria-labelledby="l-${key}"><button type="button" id="dn-${key}" data-act="bump" data-id="${key}" data-by="-1" ${S[key] <= lo ? 'disabled' : ''} aria-label="Fewer">−</button><output>${S[key]}</output><button type="button" id="up-${key}" data-act="bump" data-id="${key}" data-by="1" ${S[key] >= hi ? 'disabled' : ''} aria-label="More">+</button></div></div>`;
const input = (key, label, type, extra = '', sub = '') => `<label class="field"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><input type="${type}" id="set-${key}" data-act="set" data-id="${key}" value="${esc(S[key])}" ${extra}></label>`;
const toggle = (key, label, sub = '') => `<label class="field switch"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" role="switch" id="set-${key}" data-act="flag" data-id="${key}" ${S[key] ? 'checked' : ''}></label>`;
const amounts = d => d.ing.map(l => {
  const [n, q, u] = l.split('|');
  const a = amount(q === 'W' ? weightOf(d, S) : +q * portions(S), u);
  return a ? `${n} ${a}` : n;
});

/* ---------- menu ---------- */
function menuView() {
  const all = allDishes(S);
  return `<section class="intro"><h2>What are you having?</h2><p>Tick your dishes. The shopping list and cooking times follow.</p>
    <div class="row">${stepper('adults', 'Adults', 1, 30)}${stepper('kids', 'Children', 0, 20, 'Half portions')}</div></section>
    ${CATEGORIES.map(([id, name]) => {
      const list = all.filter(d => d.cat === id);
      return list.length ? `<section class="cat"><h3>${name}</h3><ul class="dishes">${list.map(dishRow).join('')}</ul></section>` : '';
    }).join('')}
    <section class="cat"><h3>Add your own dish</h3><form id="custom" class="panel form">
      <label class="field"><span>Name</span><input name="name" required maxlength="60" autocomplete="off"></label>
      <label class="field"><span>Course</span><select name="course"><option value="main">Main course</option><option value="starter">Starter</option><option value="pud">Pudding</option></select></label>
      <label class="field"><span>Prep minutes</span><input name="prep" type="number" min="0" max="600" value="10" inputmode="numeric"></label>
      <label class="field"><span>Cooked in</span><select name="where"><option value="oven">Oven</option><option value="hob">Hob</option><option value="slow">Slow cooker</option><option value="none">No cooking</option></select></label>
      <label class="field"><span>Cooking minutes</span><input name="cook" type="number" min="0" max="900" value="30" inputmode="numeric"></label>
      <label class="field"><span>Oven °C fan</span><input name="temp" type="number" min="50" max="250" value="180" inputmode="numeric"></label>
      <label class="field wide"><span>To buy, separated by commas</span><input name="shop" maxlength="400" autocomplete="off"></label>
      <label class="check wide"><input type="checkbox" name="ahead"><span class="mark"></span><span class="lbl">Can be prepared the night before</span></label>
      <button class="btn wide">Add dish</button></form></section>`;
}

const DEFAULTS = Object.fromEntries(DISHES.map(d => [d.id, d.method]));
function dishRow(d) {
  const on = d.custom || S.dishes[d.id], open = on && openDish === d.id;
  const tags = [d.weight && on ? `${weightOf(d, S)} kg` : '', d.veg ? 'Vegetarian' : '', canAhead(d) ? 'Can start the night before' : '', d.steps.every(x => x.help) ? 'Suits a helper' : ''].filter(Boolean).map((t, i) => (i ? t.toLowerCase() : t)).join(', ');
  return `<li class="dish ${on ? 'on' : ''}">${d.custom ? `<div class="check own"><span class="lbl">${esc(d.name)}<small>${tags}</small></span></div>` : check('dish', d.id, on, esc(d.name), tags)}
    ${on ? `<button type="button" class="quiet" id="open-${d.id}" data-act="open" data-id="${d.id}" aria-expanded="${!!open}" aria-label="Details for ${esc(d.name)}">Details</button>` : ''}
    ${on && d.methods ? `<label class="method"><span>Cook it by</span><select id="m-${d.id}" data-act="method" data-id="${d.id}"><option value="">${esc(DEFAULTS[d.id])}</option>${d.methods.map(m => `<option value="${m.id}" ${d.using === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>` : ''}
    ${open ? details(d) : ''}</li>`;
}

function foilFields(d, i) {
  const f = foilTimes(d, i, S);
  const one = (act, label, v) => `<label class="field"><span>${label}</span><span class="mins"><input type="number" id="${act}-${d.id}" data-act="${act}" data-id="${d.key}" min="0" max="900" step="5" inputmode="numeric" value="${v}"> min</span></label>`;
  return `${one('foilOn', 'Roast under foil', f.on)}${one('foilOff', 'Roast with the foil off', f.off)}
    <p class="small">${duration(f.on + f.off)} in the oven. ${f.on + f.off === f.guide ? 'That matches the guide' : `The guide is ${duration(f.guide)}`} for ${weightOf(d, S)} kg.${f.on + f.off < f.guide ? ' Yours is shorter, so check carefully that it reaches 75°C.' : ''}</p>`;
}

function details(d) {
  const af = d.steps.find(x => x.af);
  const edited = d.steps.some((_, i) => S.times[`${d.key}.${i}`] != null) || [S.weights, S.foilOn, S.foilOff].some(o => o[d.id] != null || o[d.key] != null);
  return `<div class="details">
    ${d.weight ? `<label class="field"><span>Weight in kg<small>Sets the roasting time</small></span><input type="number" id="w-${d.id}" data-act="weight" data-id="${d.id}" min="0.5" max="15" step="0.1" value="${weightOf(d, S)}"></label>` : ''}
    ${d.steps.some(st => st.core === 'beef') ? `<label class="field"><span>How do you like it?</span><select id="beef" data-act="beef">${Object.entries(BEEF).map(([id, x]) => `<option value="${id}" ${S.beef === id ? 'selected' : ''}>${x.name}, ${x.out}°C</option>`).join('')}</select></label>` : ''}
    ${d.steps.map((st, i) => st.onlyNb && !(S.night && !S.nightOff[d.id]) ? '' : st.foil ? foilFields(d, i) : `<label class="field"><span>${esc(st.n)}</span><span class="mins"><input type="number" id="t-${d.id}-${i}" data-act="time" data-id="${d.key}.${i}" min="0" max="900" step="5" inputmode="numeric" value="${stepMinutes(d, i, S)}"> min</span></label>`).join('')}
    ${af && S.air ? `<label class="field"><span>Cook in</span><select id="p-${d.id}" data-act="place" data-id="${d.id}">${[['', 'Whichever suits'], ['oven', 'Oven'], ['air', 'Air fryer']].map(([v, n]) => `<option value="${v}" ${(S.place[d.id] || '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
    ${d.cat === 'table' ? '' : `<label class="link"><span>Your recipe link</span><input type="url" id="r-${d.id}" data-act="recipe" data-id="${d.id}" value="${esc(S.recipes[d.id] || '')}" placeholder="https://" autocomplete="off"></label>
    <p class="small">${S.recipes[d.id] ? `<a href="${esc(S.recipes[d.id])}" target="_blank" rel="noopener">Open your recipe</a>` : `<a href="https://www.bbcgoodfood.com/search?q=${encodeURIComponent(d.name)}" target="_blank" rel="noopener">Search BBC Good Food</a>, sort by rating, then paste the link here. Match the timings above to your recipe.`}</p>`}
    <p class="small">${d.custom ? '' : `For ${people(S)}: ${esc(amounts(d).join(', '))}.`}${d.credit ? ` ${esc(d.credit)}.` : ''}</p>
    <div class="acts">${edited ? `<button type="button" class="quiet" data-act="reset" data-id="${d.id}">Use default timings</button>` : ''}${d.custom ? `<button type="button" class="quiet" data-act="remove" data-id="${d.id}">Remove dish</button>` : ''}</div></div>`;
}

/* ---------- one colour for each place ---------- */
const COLOUR = [['Oven', 'oven'], ['Air fryer', 'air'], ['Hob', 'hob'], ['Slow cooker', 'slow'], ['Microwave', 'micro'], ['Table', 'table']];
const tint = where => COLOUR.find(([n]) => String(where).startsWith(n))?.[1] || 'prep';
const tag = (where, text = where) => (where ? `<span class="tag at-${tint(where)}">${esc(text)}</span>` : '');

/* ---------- boxes: which dish cooks where ---------- */
let held = null; // the chip picked up by tapping, as kind:dish
// Which boxes a chip may go in. Two sets of boxes: where a dish cooks, and when it is prepped.
const fits = key => { const [kind, id] = key.split(':'); return kind === 'when' ? ['day', 'night'] : placesFor(id, S).map(x => x.place); };
const chip = (kind, d, sub) => { const key = `${kind}:${d.id}`; return `<button type="button" class="chip ${held === key ? 'held' : ''}" id="chip-${kind}-${d.id}" data-act="hold" data-id="${key}" aria-pressed="${held === key}">${DOTS}<span>${esc(d.name)}<small>${sub}</small></span></button>`; };
const boxEl = (kind, id, name, colour, chips, empty) => {
  const mine = held?.startsWith(kind + ':'), ok = mine && fits(held).includes(id.replace(/\d$/, '')), inside = chips.includes('aria-pressed="true"');
  return `<div class="box-in at-${colour} ${mine ? (ok ? 'ok' : 'no') : ''}" data-box="${id}"><h4>${name}</h4>${chips}${ok && !inside ? `<button type="button" class="here" data-act="puthere" data-id="${id}">Move here</button>` : !chips ? `<p class="small">${empty}</p>` : ''}</div>`;
};
function whenBoxes(p) {
  const list = p.dishes.filter(canAhead); if (!list.length) return '';
  const into = on => list.filter(d => isAhead(d, S) === on).map(d => chip('when', d, on ? esc(d.steps.filter(x => x.nb).at(-1).nb) : 'Can be done ahead')).join('');
  return `<section class="boxset"><h3>When things are prepped</h3><p class="small">Drag a dish across to do its prep the night before, or tap it and then tap the box.</p>
    <div class="boxes wide-boxes">${boxEl('when', 'night', `Night before${S.night ? `, from ${S.nightStart}` : ''}`, 'night', into(true), 'Nothing yet. Drop a dish here to get ahead.')}${boxEl('when', 'day', 'On the day', 'prep', into(false), 'Everything that can be done ahead is.')}</div></section>`;
}
function boxes(p) {
  const list = [...(S.ovens > 1 ? Array.from({ length: S.ovens }, (_, i) => [`oven${i}`, `Oven ${i + 1}`]) : [['oven0', 'Oven']]), ['hob', 'Hob'], ['air', 'Air fryer'], ['slow', 'Slow cooker'], ['micro', 'Microwave']];
  const at = {}, chips = p.dishes.filter(d => homeStep(d.steps));
  for (const d of chips) {
    const x = [...p.day.steps, ...p.night.steps].find(x => x.dish === d && x.idx === homeStep(d.steps).i);
    if (x) (at[x.where] ||= []).push([d, x]);
  }
  return `<section class="boxset" id="boxes"><h3>Where things cook</h3><p class="small">Drag a dish into another box, or tap it and then tap the box. Times change to suit.</p>
    <div class="boxes">${list.map(([id, name]) => boxEl('cook', id, name, tint(name), (at[name] || []).map(([d, x]) =>
      chip('cook', d, `${duration(x.mins)}${x.temp || x.setting === 'High' || x.setting === 'Low' ? `, ${esc(heat(x, S))}` : ''}`)).join(''),
      S[id] === 0 ? 'You have none yet. Dropping a dish here adds one.' : 'Nothing here')).join('')}</div>
    ${Object.keys(S.place).length + Object.keys(S.method).length ? '<button type="button" class="quiet" data-act="unplace">Back to the usual places</button>' : ''}</section>`;
}
function goAhead(id, on) {
  const d = plan(S).dishes.find(x => x.id === id), had = new Set(plan(S).warnings);
  S = clean(setAhead(S, id, on)); held = null;
  toast(plan(S).warnings.find(w => !had.has(w)) || `${d.name}: prep moved to ${on ? 'the night before' : 'the day'}`); redraw();
}
function place(key, box) {
  const [kind, id] = key.split(':');
  if (kind === 'when') return goAhead(id, box === 'night');
  const d = plan(S).dishes.find(x => x.id === id), name = box.startsWith('oven') ? 'oven' : { hob: 'hob', air: 'air fryer', slow: 'slow cooker', micro: 'microwave' }[box];
  const next = putIn(S, id, box); held = null;
  if (!next) { toast(`There are no timings for ${d.name.toLowerCase()} in the ${name}. You can add it as your own dish on the menu.`); return redraw(); }
  const had = new Set(plan(S).warnings); S = clean(next);
  toast(plan(S).warnings.find(w => !had.has(w)) || `${d.name} moved to the ${name}`); redraw();
}
let lift = null;
$('#view').addEventListener('pointerdown', e => {
  const chip = e.target.closest('.chip'); if (!chip || e.button || (e.pointerType !== 'mouse' && !e.target.closest('.dots'))) return;
  lift = { chip, id: e.pointerId, x: e.clientX, y: e.clientY, sy: scrollY, on: false };
});
function overBox(e, set) { return [...set.querySelectorAll('.box-in')].find(b => { const r = b.getBoundingClientRect(); return e.x >= r.left && e.x <= r.right && e.y >= r.top && e.y <= r.bottom; }); }
function carry() {
  if (!lift?.on) return;
  const { chip, nx, ny } = lift;
  if (ny < 80) scrollBy(0, -(80 - ny) / 6); else if (ny > innerHeight - 100) scrollBy(0, (ny - innerHeight + 100) / 6);
  chip.style.translate = `${nx - lift.x}px ${ny - lift.y + scrollY - lift.sy}px`;
  const set = chip.closest('.boxes'), over = overBox({ x: nx, y: ny }, set);
  set.querySelectorAll('.box-in').forEach(b => b.classList.toggle('over', b === over && b.classList.contains('ok')));
  requestAnimationFrame(carry);
}
addEventListener('pointermove', e => {
  if (!lift || e.pointerId !== lift.id) return;
  lift.nx = e.clientX; lift.ny = e.clientY;
  if (lift.on || Math.hypot(e.clientX - lift.x, e.clientY - lift.y) < 6) return;
  lift.on = true; lift.chip.classList.add('lifted');
  const can = fits(lift.chip.dataset.id);
  lift.chip.closest('.boxes').querySelectorAll('.box-in').forEach(b => { const ok = can.includes(b.dataset.box.replace(/\d$/, '')); b.classList.toggle('ok', ok); b.classList.toggle('no', !ok); });
  carry();
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => {
  if (!lift || e.pointerId !== lift.id) return;
  const l = lift; lift = null; if (!l.on) return;
  // The click that follows a drag must not also count as a tap.
  // Touch screens send no click after a drag, so stop listening straight away or the next real tap is lost.
  const swallow = c => { c.stopPropagation(); c.preventDefault(); };
  addEventListener('click', swallow, true); setTimeout(() => removeEventListener('click', swallow, true), 40);
  const to = overBox({ x: e.clientX, y: e.clientY }, l.chip.closest('.boxes')), from = l.chip.closest('.box-in');
  if (t === 'pointerup' && to && to !== from) place(l.chip.dataset.id, to.dataset.box); else redraw();
});

/* ---------- kitchen ---------- */
const names = (key, n, role) => (n ? `<div class="names">${Array.from({ length: n }, (_, i) => `<label><span>${role} ${n > 1 ? i + 1 : ''}</span><input id="${key}-${i}" data-act="name" data-id="${key}.${i}" maxlength="20" value="${esc(S[key][i])}" placeholder="Name" autocomplete="off"></label>`).join('')}</div>` : '');
function kitchenView(p) {
  return `<section class="intro"><h2>When, and what with?</h2><p>The plan only uses the ovens, rings and hands you say you have.</p></section>
  <div class="two">
    <section class="panel"><h3>Time</h3>${input('date', 'Date', 'date', 'required')}${input('serve', 'Sit down at', 'time', 'required')}
      ${p.hasStarter ? input('starterGap', 'Minutes from starter to main', 'number', 'min="10" max="120" step="5" inputmode="numeric"') : ''}
      ${p.hasPud ? input('pudGap', 'Minutes from main to pudding', 'number', 'min="10" max="240" step="5" inputmode="numeric"') : ''}</section>
    <section class="panel"><h3>Kitchen</h3>${stepper('ovens', 'Ovens', 1, 3)}${stepper('rings', 'Hob rings', 1, 8)}${stepper('air', 'Air fryer compartments', 0, 4)}${stepper('slow', 'Slow cookers', 0, 2)}
      ${toggle('fan', 'Show fan oven temperatures', 'Turn off for a conventional oven')}</section>
    <section class="panel"><h3>People</h3>${stepper('cooks', 'Cooking', 1, 4, 'Prep, oven and hob')}${names('names', S.cooks, 'Cook')}
      ${stepper('helpers', 'Helping, not cooking', 0, 4, 'Table, drinks, plates and washing up')}${names('helperNames', S.helpers, 'Helper')}
      ${S.helpers ? '<p class="small">Add jobs for helpers under “Table and helping out” on the menu.</p>' : ''}</section>
    <section class="panel"><h3>The night before</h3>${toggle('night', 'Prepare ahead', 'Does everything it can the evening before')}
      ${S.night ? input('nightStart', 'Start at', 'time', 'required') + '<p class="small">Choose which dishes under “When things are prepped” below.</p>' : ''}</section>
    ${p.dishes.some(d => d.poultry) ? `<section class="panel"><h3>Turkey</h3>${toggle('frozen', 'It is frozen', 'Works out when to start defrosting')}${p.thaw.map(t => `<p class="note">Move the ${esc(t.dish.name.toLowerCase())} to the fridge by <b>${when(S.date, t.at)}</b>. That allows 12 hours per kg.</p>`).join('')}</section>` : ''}
  </div>${whenBoxes(p)}${p.dishes.length ? boxes(p) : ''}`;
}

/* ---------- plan ---------- */
const ZOOM_MAX = 8;
let zoom = 1;
const pen = document.createElement('canvas').getContext('2d');
const labelWidth = text => { pen.font = '500 12.5px Schibsted, system-ui, sans-serif'; return pen.measureText(text).width + 14; };
function board(part) {
  const steps = part.steps.filter(x => x.where && x.mins).map(x => (x.k === 'prep' && team(S) > 1 ? { ...x, where: personName(S, x.who), cook: x.who } : x));
  if (!steps.length) return '';
  const from = Math.floor(Math.min(...steps.map(x => x.start)) / 60) * 60, to = Math.ceil(Math.max(...steps.map(x => x.end)) / 60) * 60;
  const span = to - from, hands = team(S) > 1 ? Array.from({ length: team(S) }, (_, i) => personName(S, i)) : ['Prep'], lanes = [...hands, ...[...new Set(steps.filter(x => x.k !== 'prep').map(x => x.where))].sort((a, b) => (a === 'Hob') - (b === 'Hob') || b.localeCompare(a, 'en', { numeric: true }) * (a.startsWith('Oven') && b.startsWith('Oven') ? -1 : 1))];
  // Zoom 1 fits the whole day where the screen is wide enough. A name too long for its bar sits beside it.
  const room = Math.min(innerWidth, 1080) - 40, tail = Math.max(60, ...steps.filter(x => x.end > to - 60).map(x => labelWidth(x.dish.name))) + 12;
  const base = Math.max(56, (room - 104 - tail) / (span / 60)), px = base * zoom;
  const hours = Array.from({ length: span / 60 }, (_, i) => from + i * 60);
  return `<div class="zoom" role="group" aria-label="Chart zoom"><span>Pinch or use the buttons to zoom</span><button type="button" id="zo-${steps[0].start}" data-act="zoom" data-by="0.67" aria-label="Zoom out" ${zoom <= 1 ? 'disabled' : ''}>−</button><button type="button" id="zi-${steps[0].start}" data-act="zoom" data-by="1.5" aria-label="Zoom in" ${zoom >= ZOOM_MAX ? 'disabled' : ''}>+</button><button type="button" class="fit" data-act="zoom" data-by="0" ${zoom === 1 ? 'disabled' : ''}>Reset</button></div>
  <div class="board" tabindex="0" role="img" aria-label="Chart of when each appliance is in use. The same times are listed below."><div class="board-in" style="--w:${span / 60 * px}px;--tail:${tail}px" data-base="${span / 60 * base}">
    <div class="hours"><b></b><div>${hours.map(h => `<span style="left:${(h - from) / span * 100}%">${hhmm(h)}</span>`).join('')}</div></div>
    ${lanes.map((w, n) => {
      const rows = [];
      const bars = steps.filter(x => (n < hands.length ? x.k === 'prep' && (x.cook ?? 0) === n : x.k !== 'prep' && x.where === w)).map(x => {
        const left = (x.start - from) / 60 * px, wide = x.mins / 60 * px, text = labelWidth(x.dish.name), out = text > wide;
        let r = rows.findIndex(e => e <= left); if (r < 0) r = rows.length; rows[r] = left + (out ? wide + text : wide);
        return `<i class="at-${tint(x.k === 'prep' ? (x.help ? 'Table' : 'Prep') : x.where)}${out ? ' out' : ''}${x.foil?.off ? ' foil' : ''}" style="left:${(x.start - from) / span * 100}%;width:${x.mins / span * 100}%;top:${r * 28 + 5}px${x.foil?.off ? `;--foil:${x.foil.on / x.mins * 100}%` : ''}" title="${esc(`${x.name}, ${hhmm(x.start)} to ${hhmm(x.end)}${x.foil?.on && x.foil.off ? `, foil off at ${hhmm(x.end - x.foil.off)}` : ''}`)}"><span>${esc(x.dish.name)}</span></i>`;
      }).join('');
      return rows.length ? `<div class="lane"><b>${n < hands.length ? '' : `<span class="dot at-${tint(w)}"></span>`}${esc(w)}</b><div style="height:${rows.length * 28 + 10}px;--hour:${100 / (span / 60)}%">${bars}</div></div>` : '';
    }).join('')}</div></div>`;
}

function list(events, nextKey, uid = '') {
  const part = events[0]?.t < 0 ? 'n' : 'd';
  let last = null;
  return `<ol class="events" data-who="${uid.slice(2)}" data-part="${part}">${events.map(e => {
    const t = hhmm(e.t), show = t !== last; last = t;
    const meta = [napping(e) ? `Snoozed until ${clockAt(S.snooze[e.key])}` : '', team(S) > 1 && !uid ? (e.who < 0 ? 'Everyone' : personName(S, e.who)) : '', e.temp, e.mins ? duration(e.mins) : ''].filter(Boolean).join(', ');
    return `<li data-key="${esc(e.key)}" class="${e.kind} ${show ? 'new' : ''} ${S.done[e.key] ? 'done' : ''} ${e.key === nextKey ? 'next' : ''}" ${''}><time>${show ? t : ''}</time>${check('done', e.key, S.done[e.key], esc(e.text), tag(e.where) + (e.core ? `<span class="tag core">Middle ${e.core}°C</span>` : '') + esc(meta) + (e.note ? `<em>${esc(e.note)}</em>` : ''), uid)}${e.step && !e.step.stretch && !S.done[e.key] ? `<button type="button" class="grip" id="grip-${esc(e.key + uid)}" aria-label="Move ${esc(e.text)}. Drag, or use the up and down arrow keys.">${DOTS}</button>` : ''}</li>`;
  }).join('')}</ol>`;
}

// Which list is showing: 'all', 'split', or one cook's number.
const viewing = () => (team(S) > 1 && (S.view === 'split' || Number(S.view) < team(S)) ? S.view : 'all');
function lists(events, nextOf) {
  const v = viewing();
  if (v === 'all') return list(events, nextOf(-1)?.key);
  const who = v === 'split' ? Array.from({ length: team(S) }, (_, i) => i) : [Number(v)];
  return `<div class="people">${who.map(i => `<div>${v === 'split' ? `<h4>${esc(personName(S, i))}</h4>` : ''}${list(jobsFor(events, i), nextOf(i)?.key, `-p${i}`)}</div>`).join('')}</div>`;
}

const SNOOZE = 10;
const clockAt = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const napping = e => !S.done[e.key] && S.snooze[e.key] > Date.now();
function asleep(events, next) {
  const list = events.filter(e => napping(e) && e !== next);
  return list.length ? `<ul class="asleep" aria-label="Snoozed jobs">${list.map(e => `<li><span>${esc(e.text)}<small>Snoozed until ${clockAt(S.snooze[e.key])}</small></span><button type="button" data-act="wake" data-id="${esc(e.key)}" aria-label="Do now: ${esc(e.text)}">Do now</button></li>`).join('')}</ul>` : '';
}
// Bring jobs back when their time is up.
setInterval(() => {
  const due = Object.keys(S.snooze).filter(k => S.snooze[k] <= Date.now()); if (!due.length) return;
  const jobs = jobsOf(plan(S)).filter(e => due.includes(e.key) && !S.done[e.key]);
  for (const k of due) delete S.snooze[k];
  if (jobs.length) toast(`Snooze over: ${jobs.map(e => e.text).join(', ')}`);
  redraw();
}, 5000);

function temps(p) {
  const list = meatTemps(p, S); if (!list.length) return '';
  return `<section class="temps"><h3>Meat temperatures to hit</h3><ul>${list.map(t => `<li><b>${t.core}°C</b><div><strong>${esc(t.dish.name)}</strong><small>${esc(t.probe)} ${esc(t.extra)}</small></div></li>`).join('')}</ul>
    <p class="small">Measure in the middle, just before it comes out. 70°C held for 2 minutes is as safe as 75°C.${list.some(t => t.dish.id === 'beef' && t.core < 70) ? ' Pink beef is only for whole joints, not rolled or stuffed ones, and is best avoided for anyone pregnant, very young, elderly or unwell.' : ''}</p></section>`;
}

// Expected against scheduled. Asks about unticked jobs rather than assuming they were missed.
let showDue = false;
function progressCard(p) {
  const g = progress(p, S, Date.now()); if (!g) return '';
  const n = g.due.length, about = hhmm(g.serve);
  const guess = g.guesses.map(x => `<p>Assuming “${esc(x.name)}” started at about ${hhmm(x.at)}, when you ticked it. <button type="button" class="quiet" data-act="ontime" data-id="${esc(x.key)}">It started on time</button></p>`).join('');
  if (!n && !g.late) return `<div class="track good"><strong>${g.ahead ? `Ahead by about ${duration(g.ahead)} of prep` : 'On track'}</strong><p>Heading for ${S.serve}, as planned.</p>${guess}</div>`;
  const effect = g.late ? `Dinner would be about ${about}, ${duration(g.late)} later than planned${g.cause ? `, because of the ${esc(g.cause.name.toLowerCase())}` : ''}.` : `There is still time: dinner stays at ${S.serve}.`;
  return `<div class="track ${g.late ? 'late' : 'ask'}"><strong>${n ? `${n} job${n > 1 ? 's' : ''} should be done by now. ${n > 1 ? 'Are they' : 'Is it'}?` : `Running about ${duration(g.late)} late`}</strong>
    <p>${n ? `If ${n > 1 ? 'they still need' : 'it still needs'} doing, ` : ''}${n ? effect[0].toLowerCase() + effect.slice(1) : effect}</p>${guess}
    <div class="acts">${n ? `<button type="button" class="btn" id="caught" data-act="caughtup">${n > 1 ? `Yes, tick all ${n}` : 'Yes, tick it'}</button>${n > 1 ? `<button type="button" class="btn alt" id="which" data-act="which" aria-expanded="${showDue}">${showDue ? 'Hide the list' : 'Only some of them'}</button>` : ''}` : ''}
    ${g.late ? `<button type="button" class="btn alt" id="putback" data-act="putback" data-by="${g.late}">Move dinner to ${about}</button>` : ''}</div>
    ${n && (showDue || n === 1) ? `<ul>${g.due.map(e => `<li>${check('done', e.key, false, esc(e.text), `${tag(e.where)}planned for ${hhmm(e.t)}`, '-due')}</li>`).join('')}</ul>` : ''}</div>`;
}
setInterval(() => { if (tab === 'plan' && !drag && !document.hidden && !document.querySelector('dialog[open]')) redraw(); }, 30000);

function planView(p) {
  if (!p.dishes.length) return empty();
  const all = [...p.night.events, ...p.day.events], v = viewing();
  const nextOf = i => (follow ? nextJob(i < 0 ? all : jobsFor(all, i), S, Date.now()) : null);
  const cards = v === 'all' ? [-1] : v === 'split' ? Array.from({ length: team(S) }, (_, i) => i) : [Number(v)];
  const views = [['all', 'One list'], ['split', 'Person by person'], ...Array.from({ length: team(S) }, (_, i) => [String(i), `Just ${personName(S, i)}`])];
  return `<section class="intro"><h2>${longDate(S.date)}</h2><p>First job at ${hhmm(p.first)}, ${p.hasStarter ? 'starter' : 'dinner'} at ${S.serve}${p.hasStarter ? `, main course at ${hhmm(p.main)}` : ''}${p.hasPud ? `, pudding at ${hhmm(p.pud)}` : ''}. Tick jobs off to light the fairy lights, or drag them by the dots to rearrange.</p><p id="count"></p>${progressCard(p)}
    <div class="acts"><button type="button" class="btn" id="follow" data-act="follow" aria-pressed="${follow}">${follow ? 'Stop cooking mode' : 'Start cooking mode'}</button><button type="button" class="btn alt" data-act="tab" data-id="print">Print the plan</button><button type="button" class="btn alt" data-act="share">Copy link to share</button></div>
    ${team(S) > 1 ? `<div class="views" role="group" aria-label="Show">${views.map(([id, n]) => `<button type="button" id="view-${id}" data-act="view" data-id="${id}" aria-pressed="${v === id}">${esc(n)}</button>`).join('')}</div>` : ''}
    ${follow ? `<div class="cards">${cards.map(i => {
      const next = nextOf(i), name = i < 0 ? (next && team(S) > 1 ? (next.who < 0 ? 'Everyone' : personName(S, next.who)) : '') : personName(S, i);
      return `<div class="now"><small>${name ? `${esc(name)}: ` : ''}${next ? 'next job' : 'all done'}</small><strong>${next ? `${hhmm(next.t)} ${esc(next.text)}` : 'Merry Christmas'}</strong>${next ? `<div class="acts"><button type="button" class="btn" id="tick-${i}" data-act="tick" data-id="${esc(next.key)}">Done, show the next</button><button type="button" class="btn snooze" id="snooze-${i}" data-act="snooze" data-id="${esc(next.key)}">Snooze ${SNOOZE} min</button></div>` : ''}${asleep(i < 0 ? all : jobsFor(all, i), next)}</div>`;
    }).join('')}</div>` : ''}</section>
    ${p.warnings.length ? `<section class="warn"><h3>Worth a look</h3><ul>${p.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul></section>` : ''}
    ${p.thaw.map(t => `<p class="note">Move the ${esc(t.dish.name.toLowerCase())} to the fridge to defrost by <b>${when(S.date, t.at)}</b>.</p>`).join('')}
    ${p.night.events.length ? `<section><h3>The night before</h3>${board(p.night)}${lists(p.night.events, nextOf)}</section>` : ''}
    <section><h3>On the day</h3>${board(p.day)}${lists(p.day.events, nextOf)}</section>
    ${temps(p)}
    ${Object.keys(S.moves).length + Object.keys(S.whom).length ? '<button type="button" class="quiet" data-act="unmove">Undo all moves</button>' : ''}
    ${Object.keys(S.done).length ? '<button type="button" class="quiet" data-act="undone">Clear all ticks</button>' : ''}`;
}
const empty = () => `<section class="intro"><h2>Nothing on the menu yet</h2><p>Tick some dishes and this fills in.</p><button type="button" class="btn" data-act="tab" data-id="menu">Choose dishes</button></section>`;

/* ---------- shopping ---------- */
function shopView() {
  const groups = shopping(S), n = groups.flatMap(g => g.items), left = n.filter(i => !S.have[i.key]).length;
  return `<section class="intro"><h2>Shopping list</h2><p>${n.length ? `${left} of ${n.length} to get, for ${people(S)}. Tick anything you already have and it stays off the printout.` : 'Tick some dishes on the menu, or add items here.'}</p>
    <div class="acts"><button type="button" class="btn" data-act="printshop" ${left ? '' : 'disabled'}>Print shopping list</button><button type="button" class="btn alt" data-act="copyshop" ${left ? '' : 'disabled'}>Copy as text</button></div></section>
    <div class="shop">${groups.map(g => `<section class="panel"><h3>${g.title}</h3><ul>${g.items.map(i => `<li class="${S.have[i.key] ? 'done' : ''}">${check('have', i.key, S.have[i.key], `${esc(i.name)}`, esc(i.dishes.length > 1 ? i.dishes.join(', ') : ''))}<b>${esc(i.amount)}</b>${i.extra ? `<button type="button" class="quiet" data-act="unextra" data-id="${esc(i.name)}" aria-label="Remove ${esc(i.name)}">Remove</button>` : ''}</li>`).join('')}</ul></section>`).join('')}</div>
    <form id="extra" class="panel inline"><label class="field"><span>Add something else</span><input name="item" id="extra-item" maxlength="80" autocomplete="off"></label><button class="btn">Add item</button></form>`;
}

/* ---------- print ---------- */
const available = p => SHEETS.filter(x => !x.when || x.when(p, S));
const paper = (p, ids, large) => {
  const shop = shopping(S);
  return `<div class="paper ${large ? 'large' : ''}">${available(p).filter(x => ids.has(x.id)).map(x => x.html(S, p, shop, amounts)).join('')}</div>`;
};
function printView(p) {
  if (!p.dishes.length) return empty();
  const n = available(p).filter(x => picked.has(x.id)).length;
  return `<section class="intro"><h2>Print</h2><p>Choose your sheets. Each starts on a new page, in black on white. To keep a file, pick “Save as PDF” in the print window.</p></section>
    <div class="printing"><section class="panel">${available(p).map(x => check('sheet', x.id, picked.has(x.id), x.name, x.about)).join('')}<hr>${check('large', 'type', bigType, 'Larger type')}
    <button type="button" class="btn" data-act="print" ${n ? '' : 'disabled'}>Print ${n} sheet${n === 1 ? '' : 's'}</button></section>
    <div class="preview" tabindex="0" role="region" aria-label="Preview">${n ? paper(p, picked, bigType) : '<p>Tick a sheet to preview it.</p>'}</div></div>`;
}
function print(ids, large) {
  $('#paper').innerHTML = paper(plan(S), ids, large);
  window.print();
}

/* ---------- chart zoom: buttons, pinch, or Ctrl and scroll ---------- */
const LABELS = 92; // width of the names down the left
function setZoom(to, el, x) {
  const boards = [...document.querySelectorAll('.board')], n = Math.max(0, boards.indexOf(el)), b = boards[n]; if (!b) return;
  const was = b.querySelector('.board-in').dataset.base * zoom, at = x ?? b.clientWidth / 2;
  const time = (b.scrollLeft + at - LABELS) / was; // keep the same moment under the fingers
  zoom = Math.min(ZOOM_MAX, Math.max(1, to)); if (zoom < 1.05) zoom = 1;
  draw();
  const now = document.querySelectorAll('.board')[n];
  now.scrollLeft = time * now.querySelector('.board-in').dataset.base * zoom + LABELS - at;
}
const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
let pinch = null;
$('#view').addEventListener('touchstart', e => {
  const el = e.target.closest('.board'); if (!el || e.touches.length !== 2) return;
  const x = (e.touches[0].clientX + e.touches[1].clientX) / 2 - el.getBoundingClientRect().left, inner = el.querySelector('.board-in');
  pinch = { el, inner, x, from: gap(e.touches), to: zoom, time: (el.scrollLeft + x - LABELS) / (inner.dataset.base * zoom) };
}, { passive: true });
$('#view').addEventListener('touchmove', e => {
  if (!pinch || e.touches.length !== 2) return;
  e.preventDefault();
  pinch.to = Math.min(ZOOM_MAX, Math.max(1, zoom * gap(e.touches) / pinch.from));
  const w = pinch.inner.dataset.base * pinch.to; // stretch live, then redraw properly on letting go
  pinch.inner.style.setProperty('--w', `${w}px`); pinch.el.scrollLeft = pinch.time * w + LABELS - pinch.x;
}, { passive: false });
for (const t of ['touchend', 'touchcancel']) $('#view').addEventListener(t, () => {
  if (!pinch) return;
  const { el, x, to, time } = pinch; pinch = null;
  const n = [...document.querySelectorAll('.board')].indexOf(el);
  setZoom(to, el, x);
  const now = document.querySelectorAll('.board')[n];
  if (now) now.scrollLeft = time * now.querySelector('.board-in').dataset.base * zoom + LABELS - x;
});
$('#view').addEventListener('wheel', e => {
  const el = e.target.closest('.board'); if (!el || !e.ctrlKey) return;
  e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY / 250), el, e.clientX - el.getBoundingClientRect().left);
}, { passive: false });
let sized = innerWidth;
addEventListener('resize', () => { if (tab === 'plan' && !drag && innerWidth !== sized) { sized = innerWidth; draw(); } });
document.fonts?.ready.then(() => { if (tab === 'plan') draw(); });

/* ---------- dragging jobs up, down or to someone else's list ---------- */
let drag = null;
function drop(key, ol, to) {
  const p = plan(S), had = new Set(p.warnings), events = [...p.night.events, ...p.day.events];
  const keys = [...ol.children].map(li => li.dataset.key).filter(k => k !== undefined);
  const who = ol.dataset.who === '' ? null : Number(ol.dataset.who);
  const change = moveJob(S, p, key, keys.map(k => events.find(e => e.key === k)), to, who);
  S = clean({ ...S, ...change });
  const after = plan(S), bad = after.warnings.find(w => !had.has(w)), now = [...after.night.events, ...after.day.events].find(e => e.key === key);
  toast(bad || `${now.text}: now ${hhmm(now.t)}${team(S) > 1 ? `, ${personName(S, now.who)}` : ''}`);
}
// Prep that could be done at the other time gets a strip to drop it on, always in reach at the top of the screen.
const strip = $('#shift');
function switchable(key) {
  const p = plan(S), e = [...p.night.events, ...p.day.events].find(x => x.key === key), d = e?.step?.dish; if (!d || !canAhead(d)) return null;
  if (key[0] === 'n') return { id: d.id, on: false };
  const st = d.steps.slice(0, e.step.idx + 1);
  return !isAhead(d, S) && st.every(x => x.nb) ? { id: d.id, on: true } : null;
}
function track() {
  if (!drag) return;
  const { li, x, y } = drag, bar = drag.swap ? strip.offsetHeight + 12 : 0, edge = 90 + bar;
  drag.onStrip = !!bar && y < bar; strip.classList.toggle('over', drag.onStrip);
  // Scroll when held near the top or bottom of the screen.
  if (y < edge && !drag.onStrip) scrollBy(0, -(edge - y) / 6); else if (y > innerHeight - edge) scrollBy(0, (y - innerHeight + edge) / 6);
  li.style.translate = `0 ${y + scrollY - drag.startY}px`;
  document.querySelectorAll('.drop').forEach(el => el.classList.remove('drop', 'below'));
  const lists = [...document.querySelectorAll('.events')].filter(ol => ol.dataset.part === drag.ol.dataset.part);
  drag.over = lists.find(ol => { const r = ol.getBoundingClientRect(); return x >= r.left - 20 && x <= r.right + 20 && y >= r.top - 20 && y <= r.bottom + 20; }) || drag.ol;
  const rest = [...drag.over.children].filter(el => el !== li);
  let i = rest.findIndex(el => { const r = el.getBoundingClientRect(); return y < r.top + r.height / 2; });
  drag.to = i < 0 ? rest.length : i;
  if (i < 0) rest.at(-1)?.classList.add('drop', 'below'); else rest[i].classList.add('drop');
  drag.raf = requestAnimationFrame(track);
}
$('#view').addEventListener('pointerdown', e => {
  const grip = e.target.closest('.grip'); if (!grip || e.button) return;
  e.preventDefault(); grip.focus({ preventScroll: true });
  const li = grip.closest('li'), ol = li.parentElement;
  drag = { li, ol, id: e.pointerId, x: e.clientX, y: e.clientY, startY: e.clientY + scrollY, from: [...ol.children].indexOf(li), key: li.dataset.key };
  drag.swap = switchable(drag.key);
  if (drag.swap) { strip.textContent = drag.swap.on ? 'Drop here to do it the night before' : 'Drop here to do it on the day'; strip.classList.add('show'); }
  li.classList.add('dragging'); track();
});
addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) { drag.x = e.clientX; drag.y = e.clientY; } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null; cancelAnimationFrame(d.raf); strip.classList.remove('show', 'over');
  if (t === 'pointerup' && d.onStrip) return goAhead(d.swap.id, d.swap.on);
  if (t === 'pointerup' && d.over && (d.over !== d.ol || d.to !== d.from)) drop(d.key, d.over, d.to);
  redraw();
});
$('#view').addEventListener('keydown', e => {
  const grip = e.target.closest('.grip'), by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!grip || !by) return;
  e.preventDefault();
  const li = grip.closest('li'), ol = li.parentElement, to = [...ol.children].indexOf(li) + by;
  if (to >= 0 && to < ol.children.length) { drop(li.dataset.key, ol, to); redraw(); }
});

/* ---------- fairy lights: one bulb per job, lit as jobs are ticked ---------- */
const jobsOf = p => (p.dishes.length ? [...p.night.events, ...p.day.events] : []);
let fresh = null;
function lights(p) {
  const jobs = jobsOf(p), lit = jobs.filter(e => S.done[e.key]).length, el = $('#lights');
  el.setAttribute('aria-label', `${lit} of ${jobs.length} jobs done`);
  el.classList.toggle('full', jobs.length > 0 && lit === jobs.length);
  // Bulbs light from the left, whatever order jobs are ticked in.
  el.innerHTML = jobs.map((e, i) => `<i class="c${i % 4} ${i < lit ? 'lit' : ''} ${fresh && i === lit - 1 ? 'pop' : ''}" style="--y:${(Math.sin(i / Math.max(1, jobs.length - 1) * Math.PI * 4 - Math.PI / 2) * 4 + 4).toFixed(1)}px;--d:${(i * 0.37 % 2.4).toFixed(2)}s"></i>`).join('');
  fresh = null;
}
function ticked(key, el) {
  const p = plan(S); fresh = key; delete S.snooze[key]; S.at[key] = Date.now();
  const also = implied(p, key).filter(k => !S.done[k]);
  for (const k of also) { S.done[k] = true; delete S.snooze[k]; }
  if (also.length) toast(`Also ticked ${also.length} earlier job${also.length > 1 ? 's' : ''} that must be done by now`);
  const night = p.night.events, all = jobsOf(p);
  if (all.every(e => S.done[e.key])) { fun.celebrate(); toast('Every job done. Merry Christmas!'); }
  else if (night.some(e => e.key === key) && night.every(e => S.done[e.key])) { fun.celebrate(); toast('Night-before jobs done. Put your feet up.'); }
  else if (key.startsWith('d.serve')) fun.celebrate();
  else fun.burstFrom(el);
}
function countdown() {
  const el = $('#count'); if (!el) return;
  const left = Math.ceil((new Date(`${S.date}T${S.serve}`) - Date.now()) / 60000);
  const days = Math.floor(left / 1440);
  el.textContent = left > 0 ? `${days ? `${days} day${days > 1 ? 's' : ''} ` : ''}${duration(left % 1440)} to go` : left > -240 ? 'Time to eat!' : '';
}
setInterval(countdown, 10000);

/* ---------- drawing and events ---------- */
function draw() {
  const p = plan(S), focus = document.activeElement?.id, scroller = $('.preview')?.scrollTop, boards = [...document.querySelectorAll('.board')].map(b => b.scrollLeft);
  $('#summary').textContent = p.dishes.length ? `${people(S)}. Start ${hhmm(p.first)}, eat ${S.serve}` : 'Nothing chosen yet';
  $('#tabs').innerHTML = TABS.map(([id, n]) => `<button type="button" id="tab-${id}" data-act="tab" data-id="${id}" ${tab === id ? 'aria-current="page"' : ''} ${id === 'print' ? 'class="icon" aria-label="Print" title="Print"' : ''}>${id === 'print' ? PRINTER : n}</button>`).join('');
  $('#view').innerHTML = { menu: menuView, kitchen: kitchenView, plan: planView, shop: shopView, print: printView }[tab](p);
  lights(p); countdown(); $('#snow').setAttribute('aria-pressed', fun.snowing); $('#snow').textContent = fun.snowing ? 'Stop the snow' : 'Let it snow';
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  if (scroller) $('.preview')?.scrollTo(0, scroller);
  document.querySelectorAll('.board').forEach((b, i) => { b.scrollLeft = boards[i] || 0; });
}

// Redraw after the browser has finished moving focus and delivering the click.
let down = false, due = false;
function redraw() { save(); due = true; if (!down) setTimeout(flush); }
function flush() { if (due && !down) { due = false; draw(); } }
addEventListener('pointerdown', () => { down = true; }, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { down = false; setTimeout(flush, 30); }, true);

let timer;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), 3500); }
async function copy(text, ok) {
  try { await navigator.clipboard.writeText(text); toast(ok); } catch { window.prompt('Copy this:', text); }
}
const share = () => copy(`${location.origin}${location.pathname}#plan=${encode(S)}`, 'Link copied. Anyone who opens it gets this plan.');
const flip = (o, id, on) => { if (on) o[id] = true; else delete o[id]; };

async function keepAwake(on) {
  try { if (on) wake = await navigator.wakeLock?.request('screen'); else { await wake?.release(); wake = null; } } catch { /* the screen may dim; nothing else changes */ }
}
document.addEventListener('visibilitychange', () => { if (follow && !document.hidden) keepAwake(true); });

document.addEventListener('change', e => {
  const el = e.target, { act, id } = el.dataset;
  if (!act) return;
  if (act === 'dish') flip(S.dishes, id, el.checked);
  else if (act === 'done') { flip(S.done, id, el.checked); if (!el.checked) delete S.at[id]; if (el.checked) ticked(id, el.nextElementSibling); }
  else if (act === 'have') flip(S.have, id, el.checked);
  else if (act === 'name') { const [key, i] = id.split('.'), list = [...S[key]]; list[i] = el.value; S = clean({ ...S, [key]: list }); }
  else if (act === 'flag') { S[id] = el.checked; if (id === 'night') S.nightOff = {}; }
  else if (act === 'set') S = clean({ ...S, [id]: el.value === '' ? S[id] : el.value });
  else if (['time', 'weight', 'foilOn', 'foilOff'].includes(act)) {
    const o = { time: 'times', weight: 'weights' }[act] || act, next = { ...S[o] };
    if (el.value === '') delete next[id]; else next[id] = el.value;
    S = clean({ ...S, [o]: next });
  }
  else if (act === 'recipe') {
    const url = webLink(el.value);
    if (url) S.recipes[id] = url; else { delete S.recipes[id]; if (el.value.trim()) toast('That link needs to start with https://'); }
  }
  else if (act === 'beef') S.beef = el.value;
  else if (act === 'method') {
    if (el.value) S.method[id] = el.value; else delete S.method[id];
    const kit = DISHES.find(d => d.id === id).methods.find(m => m.id === el.value)?.needs;
    if (kit && !S[kit]) { S[kit] = 1; toast(`${kit === 'slow' ? 'Slow cooker' : 'Air fryer'} added to your kitchen`); }
  }
  else if (act === 'place') { if (el.value) S.place[id] = el.value; else delete S.place[id]; }
  else if (act === 'sheet') { if (el.checked) picked.add(id); else picked.delete(id); }
  else if (act === 'large') bigType = el.checked;
  redraw();
});

document.addEventListener('click', e => {
  const el = e.target.closest('button[data-act]'); if (!el) return;
  const { act, id } = el.dataset;
  if (act === 'tab') { held = null; tab = id; draw(); scrollTo(0, 0); return; }
  if (act === 'zoom') { const by = Number(el.dataset.by); return setZoom(by ? zoom * by : 1, el.closest('.zoom').nextElementSibling); }
  if (act === 'bump') S[id] += Number(el.dataset.by);
  else if (act === 'view') S.view = id;
  else if (act === 'hold') held = held === id ? null : id;
  else if (act === 'puthere') return place(held, id);
  else if (act === 'unplace') { S.place = {}; S.method = {}; }
  else if (act === 'open') openDish = openDish === id ? null : id;
  else if (act === 'reset') { for (const k of Object.keys(S.times)) if (k.startsWith(id + '.') || k.startsWith(id + '~')) delete S.times[k]; for (const o of [S.weights, S.foilOn, S.foilOff]) for (const k of Object.keys(o)) if (k === id || k.startsWith(id + '~')) delete o[k]; }
  else if (act === 'remove') S.custom = S.custom.filter(c => c.id !== id);
  else if (act === 'unextra') S.extras = S.extras.filter(x => x !== id);
  else if (act === 'unmove') { S.moves = {}; S.after = {}; S.whom = {}; }
  else if (act === 'undone') { S.done = {}; S.at = {}; S.snooze = {}; }
  else if (act === 'follow') { follow = !follow; keepAwake(follow); }
  else if (act === 'tick') { S.done[id] = true; ticked(id, el); }
  else if (act === 'which') showDue = !showDue;
  else if (act === 'ontime') delete S.at[id];
  else if (act === 'caughtup') {
    // Done earlier, at some unknown time: tick them without claiming they happened now.
    const g = progress(plan(S), S, Date.now());
    for (const e of g?.due || []) { S.done[e.key] = true; fresh = e.key; }
    showDue = false; fun.burstFrom(el, 60, 8); toast('All caught up');
  }
  else if (act === 'putback') {
    S = clean(putBack(plan(S), S, Number(el.dataset.by)));
    toast(`Dinner is now at ${S.serve}. Anything already cooking keeps its own times.`);
  }
  else if (act === 'snooze') {
    const job = jobsOf(plan(S)).find(e => e.key === id);
    S.snooze[id] = Math.max(Date.now(), S.snooze[id] || 0) + SNOOZE * 60000;
    toast(job.big || job.kind === 'oven' ? 'Snoozed. The rest of the plan does not move, so watch the clock on this one.' : `Snoozed until ${clockAt(S.snooze[id])}`);
  }
  else if (act === 'wake') delete S.snooze[id];
  else if (act === 'cracker') return fun.cracker();
  else if (act === 'snow') fun.setSnow(!fun.snowing);
  else if (act === 'print') return print(picked, bigType);
  else if (act === 'printshop') return print(new Set(['shopping']), false);
  else if (act === 'copyshop') return copy(shopping(S).map(g => [g.title, ...g.items.filter(i => !S.have[i.key]).map(i => `- ${i.name}${i.amount ? ` (${i.amount})` : ''}`)]).filter(g => g.length > 1).map(g => g.join('\n')).join('\n\n'), 'Shopping list copied');
  else if (act === 'files') return $('#files').showModal();
  else if (act === 'closefiles') return $('#files').close();
  else if (act === 'openfile') return $('#file').click();
  else if (act === 'download') {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([toFile(S)], { type: 'application/json' }));
    a.href = url; a.download = `christmas-dinner-${S.date.slice(0, 4)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('#files').close(); toast('Plan downloaded'); return;
  }
  else if (act === 'share') { $('#files').close(); return share(); }
  redraw();
});

document.addEventListener('submit', e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (e.target.id === 'custom') {
    if (!f.name.trim()) return;
    S = clean({ ...S, custom: [...S.custom, { ...f, name: f.name.trim(), id: 'c' + Date.now().toString(36) }] });
    toast(`${f.name.trim()} added to the menu`); draw();
  } else if (e.target.id === 'extra') {
    const item = f.item.trim(); if (!item) return;
    if (!S.extras.includes(item)) S.extras.push(item);
    draw(); $('#extra-item').value = '';
  }
  save();
});

$('#files').addEventListener('click', e => { if (e.target.id === 'files') e.target.close(); });
$('#file').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  let got; try { got = fromFile(await file.text()); } catch { $('#files').close(); return toast('That file is not a saved Christmas dinner plan. Your plan has not changed.'); }
  if (!confirm('Open this plan? It replaces the one on this device, including anything ticked off.')) return;
  S = got.plan; openDish = null; $('#files').close(); save(); draw();
  toast(got.old ? 'Plan opened, moved to the next Christmas with the ticks cleared' : 'Plan opened');
});

// Ctrl+P prints the chosen sheets rather than the screen.
addEventListener('beforeprint', () => { if (!$('#paper').innerHTML) $('#paper').innerHTML = paper(plan(S), picked, bigType); });
addEventListener('afterprint', () => { $('#paper').innerHTML = ''; });
save(); draw();
