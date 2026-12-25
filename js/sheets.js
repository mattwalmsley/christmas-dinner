// The printable sheets. Each returns HTML for one section of paper.
import { hhmm, duration, heat, COOKING, meatTemps, weightOf, personName, team, jobsFor } from './plan.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const people = s => `${s.adults} adult${s.adults === 1 ? '' : 's'}${s.kids ? ` and ${s.kids} ${s.kids === 1 ? 'child' : 'children'}` : ''}`;
export const longDate = (iso, shift = 0) => {
  const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + shift);
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
};
export const when = (iso, min) => `${longDate(iso, Math.floor(min / 1440))} at ${hhmm(min)}`;
const box = '<span class="box"></span>';
const head = (title, sub) => `<header><h2>${esc(title)}</h2><p>${esc(sub)}</p></header>`;
const sheet = (cls, body) => `<section class="sheet ${cls}">${body}</section>`;

function byTime(events, row) {
  let last = null;
  return events.map(e => { const t = hhmm(e.t); const out = row(e, t === last ? '' : t); last = t; return out; }).join('');
}

const jobs = (events, s) => `<table class="run"><thead><tr><th>Time</th><th>Job</th>${s ? '<th>Who</th>' : ''}<th>Where</th><th>For</th></tr></thead><tbody>${
  byTime(events, (e, t) => `<tr class="${e.kind}${t ? ' new' : ''}"><td class="t">${t}</td><td><div class="job">${box}<div><b>${esc(e.text)}</b>${e.note ? `<small>${esc(e.note)}</small>` : ''}</div></div></td>${s ? `<td class="who">${esc(e.who < 0 ? 'Everyone' : personName(s, e.who))}</td>` : ''}<td>${esc(e.where)}${e.temp ? `<br>${esc(e.temp)}` : ''}</td><td>${e.mins ? duration(e.mins) : ''}</td></tr>`)
}</tbody></table>`;

const hot = (s, p) => { const t = meatTemps(p, s); return t.length ? `<div class="hot"><h3>Meat temperatures, in the middle</h3><p>${t.map(x => `<span>${esc(x.dish.name)} <b>${x.core}°C</b></span>`).join('')}</p></div>` : ''; };

export const SHEETS = [
  { id: 'shopping', name: 'Shopping list', about: 'Grouped by aisle. Leaves out anything you have marked as already in.',
    html: (s, p, shop) => {
      const groups = shop.map(g => ({ ...g, items: g.items.filter(i => !s.have[i.key]) })).filter(g => g.items.length);
      return sheet('shop', head('Shopping list', `For ${people(s)}`) + `<div class="cols">${groups.map(g =>
        `<div class="group"><h3>${g.title}</h3><ul>${g.items.map(i => `<li>${box}<span>${esc(i.name)}</span><b>${esc(i.amount)}</b></li>`).join('')}</ul></div>`).join('')}</div>`);
    } },
  { id: 'wall', name: 'Fridge door sheet', about: 'Big type, key times only. Readable from across the kitchen.',
    html: (s, p) => {
      const ev = [];
      for (const e of p.day.events.filter(e => e.big || e.kind === 'oven')) {
        // Several things starting together in one place become a single line.
        const same = e.kind === 'cook' && ev.find(x => x.kind === 'cook' && x.t === e.t && x.where === e.where);
        if (same) same.names.push(e.dish.name); else ev.push({ ...e, names: [e.dish?.name] });
      }
      for (const e of ev) if (e.names.length > 1) e.text = `${e.where === 'Hob' ? 'On the hob' : e.where === 'Slow cooker' ? 'Into the slow cooker' : `Into ${e.where.startsWith('Air') ? 'the air fryer' : e.where === 'Oven' ? 'the oven' : e.where.toLowerCase()}`}: ${e.names.map((n, i) => (i ? n.toLowerCase() : n)).join(', ')}`;
      return sheet('wall', head('Key times', `Eating at ${s.serve}`) + `<table><tbody>${byTime(ev, (e, t) =>
        `<tr class="${e.kind}${t ? ' new' : ''}"><td class="t">${t}</td><td>${esc(e.text)}${e.temp ? ` <i>${esc(e.temp)}</i>` : ''}</td></tr>`)}</tbody></table>${hot(s, p)}`);
    } },
  { id: 'run', name: 'Full running order', about: 'Every job on the day, with times, temperatures and notes.',
    html: (s, p) => sheet('', head('Running order', `${longDate(s.date)}, for ${people(s)}, eating at ${s.serve}`) + jobs(p.day.events, team(s) > 1 ? s : null)) },
  { id: 'people', name: 'One sheet per person', about: 'Each cook gets a page with only their own jobs.',
    when: (p, s) => team(s) > 1,
    html: (s, p) => Array.from({ length: team(s) }, (_, i) => {
      const eve = jobsFor(p.night.events, i);
      return sheet('tight', head(personName(s, i), `${longDate(s.date)}, eating at ${s.serve}`)
        + (eve.length ? `<h3>The night before</h3>${jobs(eve)}<h3>On the day</h3>` : '') + jobs(jobsFor(p.day.events, i)));
    }).join('') },
  { id: 'night', name: 'Night-before list', about: 'What to do the evening before and how to store it.',
    when: p => p.night.events.length > 0,
    html: (s, p) => sheet('', head('The night before', `${longDate(s.date, -1)}, from ${s.nightStart}`) + jobs(p.night.events, team(s) > 1 ? s : null)
      + (p.stores.length ? `<h3>How to store it</h3><ul class="plain">${p.stores.map(x => `<li>${box}<span><b>${esc(x.dish.name)}.</b> ${esc(x.text)}</span></li>`).join('')}</ul>` : '')) },
  { id: 'appliance', name: 'Oven, hob and slow cooker sheet', about: 'What goes where, so helpers can look after one thing each.',
    html: (s, p) => {
      const cook = p.day.steps.filter(x => COOKING.includes(x.k));
      return sheet('', head('What goes where', `${longDate(s.date)}, eating at ${s.serve}`) + [...new Set(cook.map(x => x.where))].sort().reverse().map(w =>
        `<h3>${esc(w)}</h3><table class="app"><thead><tr><th>In</th><th>Out</th><th>What</th><th>Heat</th><th>Middle</th></tr></thead><tbody>${cook.filter(x => x.where === w).map(x =>
          `<tr><td class="t">${hhmm(x.start)}</td><td class="t">${hhmm(x.end)}</td><td>${esc(x.name)}</td><td>${esc(heat(x, s))}</td><td>${x.core ? `${x.core}°C` : ''}</td></tr>`).join('')}</tbody></table>`).join(''));
    } },
  { id: 'cards', name: 'Dish cards', about: 'Ingredients and method for each dish, for whoever is making it.',
    html: (s, p, shop, amounts) => sheet('cards', head('Dish cards', `For ${people(s)}`) + p.dishes.map(d => {
      const steps = [...p.night.steps.map(x => ({ ...x, eve: true })), ...p.day.steps].filter(x => x.dish === d);
      return `<article><h3>${esc(d.name)}${d.weight ? ` (${weightOf(d, s)} kg)` : ''}${d.methods ? `: ${esc(d.method)}` : ''}</h3><p class="ing">${amounts(d).map(esc).join(', ')}</p><ol>${steps.map(x =>
        `<li><b>${x.eve || x.start < 0 ? 'Night before, ' : ''}${hhmm(x.start)}</b> ${esc(x.name)}${heat(x, s) ? `, ${esc(heat(x, s))}` : ''}, ${duration(x.mins)}. ${esc(x.note || '')}${x.core ? ` <b>${x.core}°C in the middle.</b>` : ''}</li>`).join('')}</ol>${s.recipes[d.id] ? `<p class="ing">Recipe: ${esc(s.recipes[d.id])}</p>` : d.credit ? `<p class="ing">${esc(d.credit)}</p>` : ''}</article>`;
    }).join('')) },
];
