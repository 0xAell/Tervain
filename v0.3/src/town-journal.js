import { writings } from './story-writings.js';
import { portraitSvg } from './portraits.js';

function canTrack(job) {
  return job.id !== 'grain-road' && job.site >= 0 && (job.status === 'available' || job.status === 'active');
}

export function trackedObjective(town, pin) {
  const tracked = town?.jobs.find((job) => job.id === pin && canTrack(job));
  return tracked ?? town?.objective ?? null;
}

function showCampaign(campaign) {
  const section = document.getElementById('journal-campaign');
  section.hidden = !campaign;
  if (!campaign) return;
  const heading = document.createElement('strong');
  heading.textContent = campaign.endingTitle || campaign.chapter;
  section.replaceChildren(heading);
  if (campaign.evidenceNotes?.length) {
    const evidence = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = `Water dispute evidence · ${campaign.evidenceNotes.length}/3`;
    const notes = document.createElement('ul');
    for (const fact of campaign.evidenceNotes) {
      const item = document.createElement('li');
      item.textContent = fact;
      notes.append(item);
    }
    evidence.append(summary, notes);
    section.append(evidence);
  }
  if (campaign.readyForCouncil) {
    const next = document.createElement('p');
    next.textContent = 'Bring the three accounts to the water council.';
    section.append(next);
  }
  if (!campaign.allocation) return;
  if (campaign.waterDecision) {
    const decision = document.createElement('p');
    decision.textContent = "Water ruling · " + campaign.waterDecision;
    const shipments = document.createElement('p');
    shipments.textContent = campaign.waterShipments;
    section.append(decision, shipments);
  }

  const seals = document.createElement('p');
  seals.textContent = 'Witness Seals ' + campaign.seals + ' / 5';
  const standings = document.createElement('ul');
  for (const witness of campaign.witnesses) {
    const item = document.createElement('li');
    item.textContent = witness;
    standings.append(item);
  }
  section.append(seals, standings);
}

function showWritings(ids, read) {
  const section = document.getElementById('journal-writings');
  const list = document.getElementById('journal-writing-list');
  const known = (ids ?? []).filter(id => Object.hasOwn(writings, id));
  section.hidden = known.length === 0;
  const focused = document.activeElement?.dataset.readWriting;
  list.replaceChildren(...known.map(id => {
    const heading = writings[id];
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.readWriting = id;
    button.dataset.actionTone = 'record';
    button.textContent = heading.title;
    button.addEventListener('click', () => read(id));
    row.append(button);
    return row;
  }));
  if (focused) list.querySelector(`[data-read-writing="${CSS.escape(focused)}"]`)?.focus();
}

function showFate(fate) {
  const section = document.getElementById('journal-fate');
  section.hidden = !fate;
  if (!fate) return;
  const duties = document.getElementById('fate-obligations');
  duties.replaceChildren(...(fate.concerns ?? []).map((concern) => {
    const text = document.createElement('p');
    text.textContent = concern;
    return text;
  }));
  document.getElementById('fate-gods').replaceChildren(...fate.gods.map(({ name, domain, sign }) => {
    const entry = document.createElement('li');
    const title = document.createElement('strong');
    const text = document.createElement('p');
    title.textContent = name;
    text.textContent = sign || domain;
    entry.append(title, text);
    return entry;
  }));
}

function showPeople(actors, findPerson) {
  const section = document.getElementById('journal-people');
  const list = document.getElementById('journal-people-list');
  if (!section || !list) return;
  const folks = (actors ?? []).filter((a) => a.name && a.role);
  section.hidden = folks.length === 0;
  if (!folks.length) return;
  list.replaceChildren(...folks.map((actor) => {
    const item = document.createElement('li');
    item.className = 'journal-person';
    const face = document.createElement('span');
    face.className = 'journal-person-portrait';
    face.setAttribute('aria-hidden', 'true');
    face.innerHTML = portraitSvg(actor.name, /troubled|hungry|nervous|fever/i.test(actor.condition || '') ? 'worried' : 'neutral');
    const body = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${actor.name} · ${actor.role}`;
    const status = document.createElement('small');
    status.textContent = [actor.people, actor.home, actor.activity, actor.condition].filter(Boolean).join(' · ');
    const bio = document.createElement('p');
    bio.textContent = actor.background || '';
    body.append(title, status, bio);
    if (actor.canFind) {
      const find = document.createElement('button');
      find.type = 'button';
      find.dataset.actionTone = 'conversation';
      find.className = 'journal-find-person';
      find.textContent = 'Find nearby';
      find.setAttribute('aria-label', 'Find ' + actor.name);
      find.onclick = () => findPerson(actor.id);
      body.append(find);
    }
    item.append(face, body);
    return item;
  }));
}

export function showTownJournal(town, pin, track, read, actors, findPerson) {
  showCampaign(town?.campaign);
  showFate(town?.fate);
  showWritings(town?.life?.writings, read);
  showPeople(actors, findPerson);
  const objective = trackedObjective(town, pin);
  const trackingJob = !!pin && objective?.id === pin;
  const lead = document.getElementById('journal');
  lead.textContent = trackingJob ? 'Tracking · ' + objective.title : objective?.title ?? '';
  lead.hidden = !lead.textContent;
  const detail = document.getElementById('journal-detail');
  detail.textContent = objective?.detail ?? '';
  detail.hidden = !detail.textContent;
  const main = document.getElementById('journal-main-lead');
  main.hidden = !trackingJob || !(town?.objective?.site >= 0);
  if (!main.hidden) {
    document.getElementById('journal-main-title').textContent = town.objective.title;
    document.getElementById('journal-main-detail').textContent = town.objective.detail;
  }

  const supplies = town?.objective?.crossingSupplies;
  const crossing = document.getElementById('journal-crossing-supplies');
  crossing.hidden = !supplies?.length;
  crossing.textContent = crossing.hidden ? '' : 'Crossing supplies · ' +
    supplies.map(({ name, inPack, required }) => `${name} ${inPack}/${required}`).join(' · ');

  const jobs = town?.jobs ?? [];
  const focused = document.activeElement?.dataset.trackJob;
  const renderJob = (job) => {
    const item = document.createElement('li');
    item.dataset.status = job.status;
    const title = document.createElement('strong');
    title.textContent = job.title;
    item.append(title);
    if (job.status === 'complete') {
      const state = document.createElement('span');
      state.className = 'town-job-status';
      state.textContent = 'Complete';
      item.append(state);
    }
    const note = document.createElement('p');
    note.textContent = job.detail;
    item.append(note);
    if (job.supply) {
      const supply = document.createElement('p');
      const { name, inPack, required } = job.supply;
      supply.className = 'expedition-supply';
      supply.dataset.supplied = String(inPack >= required);
      supply.textContent = `${name} in pack: ${inPack} of ${required} needed`;
      item.append(supply);
    }
    if (canTrack(job)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.trackJob = job.id;
      button.dataset.actionTone = 'movement';
      button.setAttribute('aria-pressed', String(pin === job.id));
      button.setAttribute('aria-label', (pin === job.id ? 'Untrack ' : 'Track ') + job.title);
      button.textContent = pin === job.id ? 'Tracked' : 'Track';
      button.addEventListener('click', () => track(job.id));
      item.append(button);
    }
    return item;
  };
  for (const [section, list, expedition] of [
    ['journal-expeditions', 'expedition-route-list', true],
    ['town-jobs', 'town-job-list', false],
  ]) {
    const entries = jobs.filter(job => Boolean(job.expedition) === expedition);
    document.getElementById(section).hidden = !entries.length;
    document.getElementById(list).replaceChildren(...entries.map(renderJob));
  }
  if (focused) document.getElementById('menu').querySelector(`[data-track-job="${CSS.escape(focused)}"]`)?.focus();
}
