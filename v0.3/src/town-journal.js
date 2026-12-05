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

export function showTownJournal(town, pin, track) {
  showCampaign(town?.campaign);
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
