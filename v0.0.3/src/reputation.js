/**
 * Gothic 3–inspired Settlement & Regional Standing system for Bellwether Vale.
 * Computes transparent 0–100% community standing directly from authoritative deeds,
 * witness complaints, and regional Accord expeditions (study ref: macro #076 & burst B07).
 */

export function standingTier(score, { underComplaint = false, lifeTaken = false } = {}) {
  if (lifeTaken) return 'Blood on the Record';
  if (underComplaint) return 'Under Complaint';
  if (score >= 75) return 'Sworn Witness';
  if (score >= 45) return 'Trusted Neighbor';
  if (score >= 20) return 'Known Hand';
  return 'Wary Outsider';
}

function jobDone(jobs, id) {
  return jobs.some((job) => job.id === id && job.status === 'complete');
}

function jobActive(jobs, id) {
  return jobs.some((job) => job.id === id && job.status === 'active');
}

function parseRegionalStanding(witnessLine, unlocked) {
  if (!witnessLine) return unlocked ? 10 : 0;
  const match = /(\d+)%\s*standing/i.exec(witnessLine);
  if (match) return Math.max(0, Math.min(100, Number(match[1])));
  return unlocked ? 15 : 0;
}

export function computeValeStanding(town, state = {}) {
  const jobs = town?.jobs ?? [];
  const campaign = town?.campaign ?? null;
  const concerns = town?.fate?.concerns ?? [];
  const underComplaint = jobActive(jobs, 'westbank-justice');
  const lifeTaken = concerns.some((c) => /keeps the dead|names of the dead|memorial stone/i.test(c))
    || jobs.some((j) => j.id === 'westbank-justice' && /killing|found .* dead/i.test(j.detail || ''));

  let westbank = 12; // Arriving stranger baseline ("Wary Outsider")
  if (state.objective !== 7 || jobs.some((j) => j.status === 'complete' || j.status === 'active')) westbank += 4;
  if (jobDone(jobs, 'lost-dispatch')) westbank += 12;
  if (jobDone(jobs, 'landing-marker')) westbank += 12;
  if (jobDone(jobs, 'stalled-wagon')) westbank += 14;
  if (jobDone(jobs, 'carters-drill')) westbank += 6;
  if (state.built) westbank += 14;
  if (campaign?.sentinelReleased) westbank += 12;
  else if (jobDone(jobs, 'flood-watch')) westbank += 6;
  if (state.bell) westbank += 10;
  if (jobDone(jobs, 'grain-road')) westbank += 8;
  if (campaign?.allocation) westbank += campaign.allocation === 'rotation' ? 14 : 10;
  if (jobDone(jobs, 'halvar-ring')) westbank += 8;

  if (underComplaint) westbank -= 32;
  if (lifeTaken) westbank = Math.min(westbank, 18);
  westbank = Math.max(0, Math.min(100, westbank));

  const roadUnlocked = Boolean(
    campaign && (
      campaign.seals > 0 ||
      jobs.some((j) => ['alder', 'rimeward', 'saltward'].includes(j.id))
    )
  );
  const witnesses = campaign?.witnesses ?? [];
  const regionScore = (id, labelPrefix) => {
    const line = witnesses.find((w) => w.startsWith(labelPrefix));
    let score = parseRegionalStanding(line, roadUnlocked);
    if (score < 60 && jobs.some((j) => j.id === id && j.status === 'active')) score = Math.max(score, 35);
    if (campaign?.ending === 'still-water' && score >= 60) score = Math.min(100, score + 10);
    return score;
  };

  const entries = [
    {
      id: 'westbank',
      name: 'Westbank & Rillford',
      region: 'Bellwether Crossing',
      score: westbank,
      tier: standingTier(westbank, { underComplaint, lifeTaken }),
      unlocked: true,
    },
    {
      id: 'alder',
      name: 'Alder Basin',
      region: 'Millhaven & Bramblekeep',
      score: regionScore('alder', 'Alder Basin'),
      tier: standingTier(regionScore('alder', 'Alder Basin')),
      unlocked: roadUnlocked,
    },
    {
      id: 'rimeward',
      name: 'Rimeward Heights',
      region: 'Highland Clans & Kragholt',
      score: regionScore('rimeward', 'Rimeward Heights'),
      tier: standingTier(regionScore('rimeward', 'Rimeward Heights')),
      unlocked: roadUnlocked,
    },
    {
      id: 'saltward',
      name: 'Saltward Expanse',
      region: 'Qas-Well Water-Court',
      score: regionScore('saltward', 'Saltward Expanse'),
      tier: standingTier(regionScore('saltward', 'Saltward Expanse')),
      unlocked: roadUnlocked,
    },
  ];

  return {
    westbank,
    underComplaint,
    lifeTaken,
    seals: campaign?.seals ?? 0,
    entries,
  };
}

export function standingChanges(previous, next) {
  if (!previous || !next) return [];
  const prevById = new Map(previous.entries.map((e) => [e.id, e]));
  const deltas = [];
  for (const entry of next.entries) {
    const before = prevById.get(entry.id);
    if (!before) continue;
    const delta = entry.score - before.score;
    if (delta !== 0 && (entry.unlocked || before.unlocked)) {
      deltas.push({
        id: entry.id,
        name: entry.name,
        delta,
        score: entry.score,
        tier: entry.tier,
      });
    }
  }
  return deltas;
}
