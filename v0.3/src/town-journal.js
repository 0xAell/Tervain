import { writings } from './story-writings.js';
import { portraitSvg } from './portraits.js';
import { computeValeStanding } from './reputation.js';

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
  if (!campaign.allocation) return;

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

function showPeople(actors) {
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
    status.textContent = [actor.people, actor.activity, actor.condition].filter(Boolean).join(' · ');
    const bio = document.createElement('p');
    bio.textContent = actor.background || '';
    body.append(title, status, bio);
    item.append(face, body);
    return item;
  }));
}

function showStanding(town, state) {
  const section = document.getElementById('journal-standing');
  const list = document.getElementById('journal-standing-list');
  if (!section || !list) return;
  if (!town) {
    section.hidden = true;
    return;
  }
  const standing = computeValeStanding(town, state);
  const visible = standing.entries.filter((entry) => entry.unlocked);
  section.hidden = visible.length === 0;
  list.replaceChildren(...visible.map((entry) => {
    const item = document.createElement('li');
    item.className = 'journal-standing-item';
    item.dataset.standingId = entry.id;
    const head = document.createElement('div');
    head.className = 'journal-standing-head';
    const title = document.createElement('strong');
    title.textContent = entry.name;
    const badge = document.createElement('span');
    badge.className = 'journal-standing-tier';
    badge.textContent = `${entry.score}% · ${entry.tier}`;
    head.append(title, badge);
    const sub = document.createElement('small');
    sub.textContent = entry.region;
    const track = document.createElement('div');
    track.className = 'journal-standing-bar';
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-label', `${entry.name} standing`);
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    track.setAttribute('aria-valuenow', String(entry.score));
    const fill = document.createElement('span');
    fill.style.width = `${entry.score}%`;
    if (standing.underComplaint && entry.id === 'westbank') fill.dataset.complaint = 'true';
    track.append(fill);
    item.append(head, sub, track);
    return item;
  }));
}

export function showTownJournal(town, pin, track, read, actors, state = {}) {
  showCampaign(town?.campaign);
  showStanding(town, state);
  showFate(town?.fate);
  showWritings(town?.life?.writings, read);
  showPeople(actors);
  const objective = town?.objective;
  const detail = document.getElementById('journal-detail');
  detail.textContent = objective?.detail ?? '';
  detail.hidden = !detail.textContent;

  const jobs = town?.jobs ?? [];
  const section = document.getElementById('town-jobs');
  const list = document.getElementById('town-job-list');
  section.hidden = !jobs.length;
  const focused = document.activeElement?.dataset.trackJob;
  list.replaceChildren(...jobs.map((job) => {
    const item = document.createElement('li');
    item.dataset.status = job.status;
    const title = document.createElement('strong');
    title.textContent = job.title;
    item.append(title);
    const note = document.createElement('p');
    note.textContent = job.detail;
    item.append(note);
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
  }));
  if (focused) list.querySelector(`[data-track-job="${CSS.escape(focused)}"]`)?.focus();
}
