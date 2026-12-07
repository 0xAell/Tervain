import { rollText } from './check-result.js';
import { hexDistance } from './wilderness-map.js';

const el = id => document.getElementById(id);
const icons = {
  dialogue: 'talk', craft: 'craft', journal: 'history', project: 'build', compass: 'objective',
  charter: 'history', voyage: 'movement', crew: 'company', cabin: 'camp', galley: 'lantern', trade: 'storage',
};

function make(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function image(role) {
  const node = make('img');
  node.src = `./icons/${icons[role] ?? 'objective'}.png`;
  node.alt = '';
  return node;
}

export class RoadJournal {
  constructor(action, visit, visitIsland) {
    this.action = action;
    this.visit = visit;
    this.visitIsland = visitIsland;
    this.opened = false;
    el('journal-toggle').onclick = () => this.toggle();
    el('journal-close').onclick = () => this.toggle(false);
  }

  toggle(open = !this.opened) {
    this.opened = open;
    el('journal').hidden = !open;
    el('journal-toggle').setAttribute('aria-pressed', String(open));
    if (open) el('journal-close').focus({ preventScroll: true });
  }

  sync(state) {
    el('journal-toggle').hidden = !state.town;
    if (!state.town) return;
    const { town, crew, voyage, trade, offshore } = state;
    const offshoreTarget = offshore?.sites.find(site => site.id === offshore.target);
    const offshoreIsland = offshore?.islands.find(island => island.id === offshoreTarget?.island);
    const docked = offshoreIsland && state.q === offshoreIsland.waterQ && state.r === offshoreIsland.waterR && !voyage?.moving;
    const onFoot = !state.interior && offshoreTarget && hexDistance(state, offshoreTarget) <= 16;
    const key = JSON.stringify([town.objective, town.detail, town.coins, town.animals, town.items, town.project,
      !!state.interior, crew?.chartedPassage, crew?.wonders, crew?.people.map(person => [person.id, person.known, person.hired, person.trust, person.activity, person.bond, person.bondDetail]), voyage?.form, voyage?.pilot, trade?.stops.map(stop => [stop.id, stop.q, stop.r]), trade?.receipts.at(-1), trade?.contract?.stage, trade?.contract?.invoices, offshore?.stage, offshore?.target, offshore?.clues, !!docked, !!onFoot]);
    if (key === this.key) return;
    this.key = key;
    const out = el('journal-content');
    const charter = make('section');
    charter.append(make('h3', 'Greybank commission'), make('p', town.detail));
    const coins = [town.coins + (town.coins === 1 ? ' crown' : ' crowns'), town.animals.length ? 'Draft team · ' + town.animals.join(' and ') : 'No draft team'];
    charter.append(make('p', coins.join(' · '), 'road-detail'));
    if (!town.caravanReady) {
      const materials = make('ul');
      for (const item of town.project.materials) materials.append(make('li', `${item.name} · ${item.count}/${item.needed} delivered`));
      charter.append(materials, make('p', `Yard labor ${town.project.labor}/${town.project.required} · funded ${town.project.funded}`, 'road-detail'));
      if (town.items.length) charter.append(make('p', 'Guild locker · ' + town.items.map(item => `${item.count} ${item.name.toLowerCase()}`).join(' · '), 'road-detail'));
    }
    out.replaceChildren(charter);

    if (offshore && offshore.stage !== 'available') {
      const story = make('section', '', 'charter-log');
      story.append(make('h3', 'The False Lantern'), make('p', offshore.detail));
      if (offshoreTarget && offshoreIsland) {
        if (state.interior && voyage?.form === 'ship') {
          const button = make('button', docked ? 'Go ashore' : 'Chart to ' + offshoreIsland.name, 'road-compact');
          button.onclick = () => { if (this.visitIsland(offshoreIsland)) this.toggle(false); };
          story.append(button);
        } else if (onFoot) {
          const button = make('button', 'Investigate ' + offshoreTarget.name, 'road-compact');
          button.onclick = () => { if (this.action('offshore-use', offshoreTarget.q, offshoreTarget.r)) this.toggle(false); };
          story.append(button);
        }
      }
      for (const clue of offshore.clues) {
        const article = make('article');
        article.append(make('strong', clue.title), make('p', clue.detail));
        story.append(article);
      }
      out.append(story);
    }

    const company = make('section');
    company.append(make('h3', 'Company'));
    if (voyage) company.append(make('p', `${voyage.form === 'ship' ? 'Afloat' : 'Overland'} · ${voyage.pilot ?? 'Pilot needed'}`, 'road-detail'));
    const known = crew?.people.filter(person => person.known || person.hired) ?? [];
    if (known.length) for (const person of known) {
      const article = make('article');
      article.append(make('strong', person.name), make('span', person.role + (person.hired ? ' · Aboard' : ''), 'road-detail'),
        make('p', person.bio));
      if (person.bond) article.append(make('strong', person.bond, 'bond-title'));
      if (person.bondDetail) article.append(make('p', person.bondDetail, 'road-detail'));
      company.append(article);
    }
    else company.append(make('p', 'No traveling companions yet.', 'road-detail'));
    out.append(company);

    if (trade?.stops.length) {
      const stops = make('section');
      stops.append(make('h3', 'Road and river stops'));
      for (const stop of trade.stops) {
        const article = make('article');
        article.append(make('strong', stop.name), make('p', stop.description));
        const button = make('button', state.interior ? 'Set course' : 'Visit market', 'road-compact');
        button.onclick = () => { if (this.visit(stop)) this.toggle(false); };
        article.append(button);
        stops.append(article);
      }
      const manifest = trade.contract;
      if (manifest?.stage && manifest.stage !== 'available') {
        const order = make('section', '', 'charter-log');
        order.append(make('h3', manifest.title), make('p', manifest.detail));
        for (const box of manifest.freight ?? []) order.append(make('p', `${box.count} × ${box.name}`, 'road-detail'));
        for (const note of manifest.invoices ?? []) order.append(make('p', note.line, 'road-detail'));
        out.append(order);
      }
      const recent = trade.receipts.filter(row => row.direction !== 'freight' && row.direction !== 'contract').slice(-4).reverse();
      if (recent.length) {
        const list = make('ul');
        for (const receipt of recent) list.append(make('li', receipt.line));
        stops.append(make('h3', 'Trading record'), list);
      }
      out.append(stops);
    }

    const leads = crew?.wonders.filter(wonder => wonder.known || wonder.discovered) ?? [];
    if (leads.length) {
      const survey = make('section');
      survey.append(make('h3', 'Trail notes'));
      if (crew?.chartedPassage) {
        const charted = make('article');
        charted.append(make('strong', 'The Rescue Passage'),
          make('p', 'Your crew charted the old rescue route. The recovered markers now belong to the people who still use the river.'));
        survey.append(charted);
      }
      for (const wonder of leads) {
        const article = make('article');
        article.append(make('strong', wonder.name), make('p', wonder.detail));
        if (!state.interior && !wonder.discovered) {
          const button = make('button', 'Walk to marker', 'road-compact');
          button.onclick = () => { this.toggle(false); this.action('survey', wonder.q, wonder.r); };
          article.append(button);
        }
        survey.append(article);
      }
      out.append(survey);
    }
  }
}

export class RoadDialogue {
  constructor(action, onLeave) {
    this.action = action;
    this.onLeave = onLeave;
    this.dialog = el('road-dialogue');
    el('road-dialogue-close').onclick = () => this.close();
    this.dialog.addEventListener('keydown', event => {
      if (event.code !== 'ArrowUp' && event.code !== 'ArrowDown') return;
      const choices = [...el('road-choices').querySelectorAll('button:not([disabled])')];
      const index = choices.indexOf(document.activeElement);
      if (index < 0 || choices.length < 2) return;
      event.preventDefault();
      event.stopPropagation();
      const nudge = event.code === 'ArrowUp' ? -1 : 1;
      choices[(index + nudge + choices.length) % choices.length].focus();
    });
  }

  get active() { return !this.dialog.hidden; }

  close() {
    if (!this.active) return;
    const commands = { crew: 'crew-end', trade: 'trade-close', town: 'town-close', offshore: 'offshore-close' };
    this.action(commands[this.type]);
    this.onLeave();
  }

  sync(state) {
    const crew = state.crew?.dialogue;
    const town = state.town?.dialogue;
    const market = state.trade?.dialogue;
    const discovery = state.offshore?.dialogue;
    const entry = market ?? discovery ?? crew ?? town;
    if (!entry) {
      this.dialog.hidden = true;
      this.key = this.speaker = null;
      return;
    }
    const type = market ? 'trade' : discovery ? 'offshore' : crew ? 'crew' : 'town';
    const speaker = entry.speaker ?? entry.name;
    const fresh = speaker !== this.speaker;
    this.type = type;
    this.speaker = speaker;
    this.dialog.hidden = false;
    if (el('road-speaker').textContent !== speaker) el('road-speaker').textContent = speaker;
    el('road-role').textContent = market ? state.trade.stops.find(stop => stop.id === market.id)?.name ?? '' : entry.role ?? '';
    if (el('road-line').textContent !== entry.line) el('road-line').textContent = entry.line;
    const result = el('road-roll');
    const raw = entry.roll;
    const marketSummary = el('road-market');
    marketSummary.hidden = !market;
    if (market) {
      const goods = market.stock.flatMap(row => {
        if (row.offered) return [`${row.stock} ${row.name.toLowerCase()} in stock`];
        if (row.request && row.receivable > 0) return [`${row.receivable} ${row.name.toLowerCase()} requested`];
        return [];
      });
      marketSummary.textContent = [state.town.coins + (state.town.coins === 1 ? ' crown' : ' crowns'), ...goods].join(' · ');
    }
    result.hidden = !raw;
    if (raw) {
      result.dataset.outcome = raw.success ? 'success' : 'failure';
      result.textContent = rollText(raw, speaker);
    }
    const key = JSON.stringify([type, speaker, market?.id ?? discovery?.id ?? town?.site, entry.choices]);
    if (key === this.key) return;
    const prev = document.activeElement.dataset?.choice;
    this.key = key;
    const site = state.town?.sites.find(site => site.id === town?.site);
    const panel = el('road-choices');
    panel.replaceChildren(...entry.choices.map(choice => {
      const craft = choice.id.startsWith('craft-');
      const work = choice.id === 'town-supply-build';
      const recipe = craft && state.town.recipes.find(item => item.id === choice.id);
      const button = make('button', '', 'road-choice');
      button.dataset.choice = choice.id;
      button.dataset.tone = craft || work ? 'work' : choice.skill ? 'check' : market ? 'trade' : 'social';
      button.disabled = !!choice.block;
      const body = make('span');
      body.append(make('strong', choice.label));
      const check = choice.skill ? `${choice.skill} ${choice.modifier >= 0 ? '+' : ''}${choice.modifier}${choice.advantage ? ' · Advantage' : ''}` : '';
      const details = recipe
        ? recipe.cost.map(cost => `${cost.count}/${cost.needed} ${cost.name.toLowerCase()}`).join(' · ')
        : choice.detail;
      const foot = [check, details, choice.block].filter(Boolean).join(' • ');
      if (foot) body.append(make('small', foot));
      button.append(image(craft ? 'craft' : work ? 'project' : market ? 'trade' : 'dialogue'), body);
      button.onclick = () => this.action(choice.id, site?.q ?? 0, site?.r ?? 0);
      return button;
    }));
    if (fresh || prev) {
      const options = [...panel.querySelectorAll('button:not([disabled])')];
      (options.find(button => button.dataset.choice === prev) ?? options[0] ?? el('road-dialogue-close')).focus({ preventScroll: true });
    }
  }
}
