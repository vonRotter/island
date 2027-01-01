import { t, tFor, cap } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { say as speak } from '../core/voice.js';
import { STARTERS, NEWCOMERS, GOALS } from './residents.js';
import { FAULTS } from './upkeep.js';
import { ROOMS } from './house.js';

// The journal's Town tab: who lives here, and how far the island has come: first what makes it your home, then the
// community house, what is broken, and the big jobs you have done together.

export class TownPage {
  constructor(host, town) { this.host = host; this.town = town; }

  /** The lines on the page: [icon, text, done]. */
  lines() {
    const { town } = this, T = town.T;
    if (!town.open) return GOALS.map((g) => [T.goals[g] ? '✅' : '⬜', t(`town.goal.${g}.name`), !!T.goals[g]]);
    const out = [];
    for (const { id } of T.broken) out.push([FAULTS[id].icon, `${t(`up.${id}.what`)}: ${t('page.broken')}`, false]);
    for (const r of ROOMS) out.push([r.icon, `${t(`house.${r.id}`)}: ${t(town.house.has(r.id) ? 'page.done' : 'page.waits')}`, town.house.has(r.id)]);
    if (T.market.step) out.push(['🧺', T.market.happy ? t('page.market', { n: T.market.happy, c: T.market.best }) : `${t('market.map')}: ${t(town.market.built ? 'page.done' : 'page.waits')}`, town.market.built]);
    if (town.school.open) out.push(['🔔', t('page.school', { n: town.school.n, m: town.school.total }), town.school.n > 0]);
    if (town.mend.open) out.push(['🔧', t('page.mend', { n: town.mend.n, m: town.mend.total }), town.mend.n > 0]);
    if (town.air.open) out.push(['🎈', t('page.air', { n: town.air.n, m: town.air.total }), town.air.n > 0]);
    if (town.voyage.open) out.push(['⛵', t('page.sail', { n: town.voyage.n, c: Object.keys(town.voyage.D.crew).length }), town.voyage.n > 0]);
    if (town.feast.done) out.push(['🍽️', t('page.feast', { title: t(`feast.name.${town.feast.D.name}`) }), true]);
    out.push(['🏘️', t('page.weeks', { n: T.board.weeks }), T.board.weeks > 0], ['📌', t('page.jobs', { n: T.board.done }), T.board.done > 0], ['🔨', t('page.mended', { n: T.broke.n }), T.broke.n > 0]);
    return out;
  }

  render(read = false) {
    const { host, town } = this, lives = [...STARTERS, ...NEWCOMERS];
    const who = lives.map((id) => {
      const here = town.lives(id), camp = town.camp.who === id;
      const pic = here || camp ? `<img src="${host.friends.picture(id)}" alt="" style="width:100%;display:block">` : '<div style="aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:2em;opacity:.35">?</div>';
      return `<div style="text-align:center;font-size:.85em;${here ? '' : 'opacity:.7'}"><div style="background:rgba(138,90,50,.08);border-radius:14px;padding:4px">${pic}</div>${esc(here ? town.name(id) : camp ? t('page.camp', { name: town.name(id) }) : '…')}</div>`;
    }).join('');
    const lines = this.lines(), head = t(town.open ? 'page.title' : 'page.home');
    host.hud.setPanel(`<h2>${esc(head)}</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(74px,1fr));gap:8px;margin-bottom:12px">${who}</div>
      <ul class="isl-jtasks" style="list-style:none;padding:0">${lines.map(([ic, s, ok]) => `<li style="${ok ? '' : 'opacity:.8'}">${ic} ${esc(cap(s))}</li>`).join('')}</ul>
      <div class="isl-foot">${esc(tFor(host.player?.p, town.open ? 'page.tip' : 'page.tipHome'))}</div>`);
    if (read) speak([head, ...lines.map((l) => l[1])].join('. '), 'narrator');
  }
}
