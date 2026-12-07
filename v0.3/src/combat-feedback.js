// World-projected floating combat readouts (damage, crits, misses, healing, saves)
// inspired by Alabaster Dawn's Damage Study 2: separate, legible over the target,
// fading smoothly as the impact burst recedes. Non-interactive (pointer-events: none).

const effectNames = {
  attack: 'Attack',
  opportunity: 'Opportunity attack',
  'ally-bow': 'Ally’s shortbow',
  'ally-sling': 'Ally’s sling',
  'sacred-flame': 'Sacred Flame',
  'guiding-bolt': 'Guiding Bolt',
  'cure-wounds': 'Cure Wounds',
  grapple: 'Grapple',
  escape: 'Break free',
  release: 'Release',
};

function effectRollDetail(effect) {
  const { roll, otherRoll, rollMode, total, targetArmor, saveDc, opposedTotal, coverBonus } = effect;
  if (!Number.isInteger(total)) return '';
  if (Number.isInteger(saveDc)) return `DEX save ${total} vs DC ${saveDc}`;
  if (Number.isInteger(opposedTotal))
    return `Contest ${total} vs ${opposedTotal}${total === opposedTotal ? ' · Tie, hold unchanged' : ''}`;
  if (!Number.isInteger(targetArmor)) return '';
  const twoDice = Number.isInteger(roll) && Number.isInteger(otherRoll) && rollMode !== 0;
  const kept = twoDice ? (rollMode > 0 ? Math.max(roll, otherRoll) : Math.min(roll, otherRoll)) : roll;
  const result = kept === 1 ? 'Natural 1 · Automatic miss' :
    kept === 20 ? 'Natural 20 · Automatic hit' : `Attack ${total} vs AC ${targetArmor}`;
  const cover = coverBonus > 0 ? `Cover +${coverBonus} AC` : '';
  const dice = twoDice ? `${rollMode > 0 ? 'Advantage' : 'Disadvantage'} ${roll}/${otherRoll}, kept ${kept}` : '';
  return [result, cover, dice].filter(Boolean).join(' · ');
}

export function describeEffect(effect, healthChange, stopped = false) {
  const { kind, actor, hit, critical } = effect;
  const name = effectNames[kind];
  if (!name) return null;
  const source = actor === 'enemy' ? `Foe · ${name}` : name;
  const detail = effectRollDetail(effect);
  if (!hit) {
    const result = { grapple: 'Failed', escape: 'Failed', 'sacred-flame': 'Evaded' }[kind] ?? 'Missed';
    return { text: `${source} · ${result}`, tone: 'neutral', detail };
  }
  if (kind === 'release' || kind === 'escape' || kind === 'grapple') {
    const result = { release: 'Released', escape: 'Escaped', grapple: 'Held' }[kind];
    return { text: `${source} · ${result}`, tone: actor === 'enemy' ? 'offense' : 'control', detail };
  }
  if (kind === 'cure-wounds') return { text: `${source} · ${healthChange ? `+${healthChange} HP` : 'Healed'}`, tone: 'recovery' };
  const change = healthChange ? ` · −${healthChange} HP` : '';
  const interruption = stopped ? ' · Movement stopped' : '';
  return { text: `${source} · ${critical ? 'Critical hit' : 'Hit'}${change}${interruption}`,
    tone: actor === 'enemy' ? 'offense' : 'impact', detail };
}

const MAX_NUMBERS = 6;

export function createCombatNumbers(host) {
  const layer = document.createElement('div');
  layer.id = 'combat-numbers';
  layer.setAttribute('aria-hidden', 'true');
  host.append(layer);

  const items = [];

  function remove(entry) {
    entry.el.remove();
    const idx = items.indexOf(entry);
    if (idx >= 0) items.splice(idx, 1);
  }

  function clear() {
    for (const entry of [...items]) remove(entry);
  }

  function spawn({ x, z, lift = 1.65, text, tone = 'damage', critical = false, durationMs = 1150, delayMs = 0 }) {
    if (!text || !Number.isFinite(x) || !Number.isFinite(z)) return;
    if (items.length >= MAX_NUMBERS) remove(items[0]);
    const el = document.createElement('div');
    el.className = 'combat-float';
    el.dataset.tone = tone;
    if (critical) el.dataset.critical = 'true';
    el.textContent = text;
    el.hidden = delayMs > 0;
    layer.append(el);
    const now = performance.now();
    // Stagger simultaneous numbers slightly so consecutive hits never stack on the exact same pixel.
    const sameSpot = items.filter((it) => Math.hypot(it.x - x, it.z - z) < 0.8).length;
    items.push({
      el,
      x,
      z,
      lift: lift + sameSpot * 0.24,
      offsetX: (sameSpot % 2 === 0 ? 1 : -1) * Math.min(26, sameSpot * 14),
      startedAt: now + delayMs,
      durationMs: critical ? Math.max(durationMs, 1350) : durationMs,
    });
  }

  function update(now, { visible = true, view, reduced = false }) {
    layer.hidden = !visible || items.length === 0;
    if (!visible) return;
    const width = window.innerWidth || 1024;
    const height = window.innerHeight || 700;
    for (let i = items.length - 1; i >= 0; i--) {
      const entry = items[i];
      const t = (now - entry.startedAt) / entry.durationMs;
      if (t < 0) continue;
      if (t >= 1) {
        remove(entry);
        continue;
      }
      const projected = view.visibleScreenPoint
        ? view.visibleScreenPoint(entry.x, entry.z, entry.lift)
        : view.worldToScreen(entry.x, entry.z, entry.lift);
      if (!projected) {
        entry.el.hidden = true;
        continue;
      }
      const [sx, sy] = projected;
      if (!Number.isFinite(sx) || !Number.isFinite(sy)) {
        entry.el.hidden = true;
        continue;
      }
      entry.el.hidden = false;
      const rise = reduced ? 0 : (1 - (1 - t) ** 2) * 34;
      const x = Math.max(24, Math.min(width - 24, sx + entry.offsetX));
      const y = Math.max(48, Math.min(height - 72, sy - rise));
      const opacity = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
      const pop = !reduced && t < 0.14 ? 0.85 + (t / 0.14) * 0.25 : 1;
      entry.el.style.opacity = opacity.toFixed(3);
      entry.el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -50%) scale(${pop.toFixed(3)})`;
    }
    if (items.length === 0) layer.hidden = true;
  }

  return { spawn, clear, update, get count() { return items.length; } };
}

export function keepTouchRoute(preview, previous, encounter) {
  if (!preview || !previous || encounter?.phase !== 'active' || encounter.turn !== 'player' || encounter.moving ||
      previous.round !== encounter.round || previous.residentSite !== encounter.residentSite) return null;
  const cell = encounter.cells.find(({ q, r }) => q === preview.q && r === preview.r);
  if (!cell?.provokes || cell.hexes !== preview.hexes || cell.route.length !== preview.route.length) return null;
  return cell.route.every(({ x, z }, i) => x === preview.route[i].x && z === preview.route[i].z) ? cell : null;
}
