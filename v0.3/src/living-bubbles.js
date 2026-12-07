// Lightweight diegetic world-space speech bubbles for Westbank's living residents.
// Non-interactive (pointer-events: none), viewport-clamped, capped at 2 concurrent bubbles.

const MAX_BUBBLES = 2;

export function createLivingBubbles(host) {
  const layer = document.createElement('div');
  layer.id = 'living-bubbles';
  layer.setAttribute('aria-hidden', 'true');
  host.append(layer);

  const active = new Map();

  function remove(id) {
    const item = active.get(id);
    if (!item) return;
    item.el.remove();
    active.delete(id);
  }

  function clear() {
    for (const id of [...active.keys()]) remove(id);
  }

  function show(id, speaker, text, durationMs = 4200, lift = 2.05) {
    if (!id || !text) return;
    const now = performance.now();
    let item = active.get(id);
    if (!item) {
      if (active.size >= MAX_BUBBLES) {
        const oldest = [...active.values()].sort((a, b) => a.expiresAt - b.expiresAt)[0];
        if (oldest) remove(oldest.id);
      }
      const el = document.createElement('div');
      el.className = 'living-bubble';
      const name = document.createElement('strong');
      const body = document.createElement('span');
      el.append(name, body);
      layer.append(el);
      item = { id, el, name, body, lift };
      active.set(id, item);
    }
    item.name.textContent = speaker;
    item.body.textContent = text;
    item.lift = lift;
    item.shownAt = now;
    item.expiresAt = now + Math.max(2800, Math.min(12000, durationMs));
    item.el.dataset.fading = 'false';
  }

  function update(now, { visible = true, view, positions }) {
    layer.hidden = !visible || active.size === 0;
    if (!visible) return;
    const width = window.innerWidth || 1024;
    const height = window.innerHeight || 700;
    const placed = [];

    for (const [id, item] of active) {
      if (now >= item.expiresAt) {
        remove(id);
        continue;
      }
      const pos = positions(id);
      if (!pos) {
        item.el.hidden = true;
        continue;
      }
      const projected = view.visibleScreenPoint
        ? view.visibleScreenPoint(pos.x, pos.z, item.lift)
        : view.worldToScreen(pos.x, pos.z, item.lift);
      if (!projected) {
        item.el.hidden = true;
        continue;
      }
      const [sx, sy] = projected;
      if (!Number.isFinite(sx) || !Number.isFinite(sy) || sx < -80 || sx > width + 80 || sy < -40 || sy > height + 40) {
        item.el.hidden = true;
        continue;
      }
      item.el.hidden = false;
      item.el.dataset.fading = String(item.expiresAt - now < 550);
      const bw = item.el.offsetWidth || 190;
      const bh = item.el.offsetHeight || 46;
      const x = Math.max(12 + bw / 2, Math.min(width - 12 - bw / 2, sx));
      let y = Math.max(66 + bh, Math.min(height - 138, sy - 10));
      // Keep two simultaneous bubbles from overlapping each other.
      for (const box of placed) {
        if (Math.abs(x - box.x) < (bw + box.w) * .52 && Math.abs(y - box.y) < (bh + box.h) * .56) {
          y = Math.max(66 + bh, box.y - box.h - 8);
        }
      }
      placed.push({ x, y, w: bw, h: bh });
      item.el.style.transform = `translate3d(${Math.round(x - bw / 2)}px, ${Math.round(y - bh)}px, 0)`;
    }
  }

  return { show, remove, clear, update, get count() { return active.size; } };
}
