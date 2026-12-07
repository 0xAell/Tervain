const palette = ['#357375', '#689892', '#95ab72', '#4e7b59', '#9a9680', '#879c61', '#b09158', '#798783', '#223531'];
const innerDiameter = .56 * .8660254 * 2;
const rowHeight = .84;

export function axial(x, z) {
  const r = z / rowHeight;
  const q = x / innerDiameter - r / 2;
  let i = Math.round(q), j = Math.round(r);
  const k = Math.round(-q - r);
  if (Math.abs(i - q) >= Math.abs(j - r) && Math.abs(i - q) >= Math.abs(k + q + r)) i = -k - j;
  else if (Math.abs(j - r) >= Math.abs(k + q + r)) j = -k - i;
  return { q: i, r: j };
}

export function hexDistance(a, b) {
  const dq = a.q - b.q, dr = a.r - b.r;
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
}

export class WildernessMap {
  constructor(canvas, getCell) {
    this.canvas = canvas;
    this.getCell = getCell;
    this.ctx = canvas.getContext('2d');
    this.land = document.createElement('canvas');
  }

  point(q, r) {
    return [this.width / 2 + (q - this.q + (r - this.r) / 2) * this.scale * innerDiameter,
      this.height / 2 + (r - this.r) * this.scale * rowHeight];
  }

  sync(state, expanded) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpi = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(rect.width * dpi), height = Math.round(rect.height * dpi);
    const scale = height / (expanded ? 97 : 33);
    const q = state.q, r = state.r;
    const landKey = [width, height, q, r, expanded, state.seed].join('/');
    Object.assign(this, { width, height, scale, q, r });
    if (this.key !== landKey) {
      this.key = landKey;
      this.land.width = this.canvas.width = width;
      this.land.height = this.canvas.height = height;
      const ctx = this.land.getContext('2d');
      ctx.fillStyle = palette[8];
      ctx.fillRect(0, 0, width, height);
      // The wider view samples one cell per marker instead of keeping the entire world resident.
      const stride = expanded ? 2 : 1;
      const rows = Math.ceil(height / scale / rowHeight / 2) + stride;
      const cols = Math.ceil(width / scale / innerDiameter / 2) + stride;
      for (let dr = -rows; dr <= rows; dr += stride) {
        const offset = Math.round(dr / 2);
        for (let dq = -cols; dq <= cols; dq += stride) {
          const tileQ = q + dq - offset, tileR = r + dr;
          const [x, y] = this.point(tileQ, tileR);
          const cell = this.getCell(tileQ, tileR);
          if (!cell || cell.biome === 8) continue;
          ctx.fillStyle = palette[cell.biome] ?? palette[2];
          const radius = .56 * stride * scale + .35;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const angle = (i * 60 + 30) * Math.PI / 180;
            const px = x + radius * Math.cos(angle), py = y + radius * Math.sin(angle);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    const ctx = this.ctx;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(this.land, 0, 0);
    const route = state.interior ? state.voyage?.route ?? [] : state.route;
    if (route.length) {
      ctx.beginPath();
      ctx.moveTo(...this.point(q, r));
      for (let i = 0; i < route.length; i += 2) ctx.lineTo(...this.point(route[i], route[i + 1]));
      ctx.strokeStyle = '#ffe39edb';
      ctx.lineWidth = 1.5 * dpi;
      ctx.stroke();
    }
    for (const placement of state.placements) this.marker(placement, '#f6bb78', 2 * dpi);
    for (const station of state.town?.sites ?? []) this.marker(station, '#e8d6a0', 2.25 * dpi);
    for (const person of state.crew?.people ?? []) if (person.present && (expanded || person.known))
      this.marker(person, '#b5e2d9', 2.65 * dpi);
    for (const wonder of state.crew?.wonders ?? []) if (wonder.known || wonder.discovered)
      this.marker(wonder, wonder.discovered ? '#ccd7a3' : '#efc17d', 2.85 * dpi);
    if (state.voyage?.launchQ != null && expanded && state.voyage.form !== 'ship')
      this.marker({ q: state.voyage.launchQ, r: state.voyage.launchR }, '#b7e0f1', 3 * dpi);
    this.hitStops = [];
    for (const stop of state.trade?.stops ?? []) {
      const wet = state.voyage?.form === 'ship' && stop.waterQ != null;
      const marker = wet ? { q: stop.waterQ, r: stop.waterR } : stop;
      this.marker(marker, wet ? '#aee5f0' : '#f2ce8a', 3.6 * dpi);
      if (expanded) this.label(marker, stop.name, dpi, stop.id);
    }
    const wagon = axial(state.caravan.x, state.caravan.z);
    if (state.caravan.mode !== 'unbuilt') this.marker(wagon, '#ffab65', 4.2 * dpi);
    this.marker({ q, r }, '#fff4be', 3.2 * dpi);
  }

  label({ q, r }, name, dpi, stop) {
    const [x, y] = this.point(q, r);
    if (x < 0 || x > this.width || y < 0 || y > this.height) return;
    const ctx = this.ctx;
    ctx.font = `${11 * dpi}px system-ui`;
    ctx.textBaseline = 'bottom';
    const width = ctx.measureText(name).width;
    const left = Math.max(2 * dpi, Math.min(this.width - width - 8 * dpi, x + 6 * dpi));
    const top = Math.max(18 * dpi, y - 3 * dpi);
    ctx.fillStyle = '#182b25d9';
    ctx.fillRect(left - 2 * dpi, top - 14 * dpi, width + 5 * dpi, 16 * dpi);
    ctx.fillStyle = '#f9eccc';
    ctx.fillText(name, left, top);
    this.hitStops.push({ q, r, stop, x, y, radius: 7 * dpi,
      rect: [left - 2 * dpi, top - 14 * dpi, left + width + 3 * dpi, top + 2 * dpi] });
  }

  marker({ q, r }, fill, size) {
    const [x, y] = this.point(q, r);
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, 2 * Math.PI);
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#293b2e';
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
  }

  pick(event) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * this.width / rect.width;
    const y = (event.clientY - rect.top) * this.height / rect.height;
    const marker = this.hitStops?.find(({ x: cx, y: cy, radius, rect: [left, top, right, bottom] }) =>
      Math.hypot(x - cx, y - cy) <= radius ||
      (x >= left && y >= top && x <= right && y <= bottom));
    if (marker) return { q: marker.q, r: marker.r, stop: marker.stop };
    const tile = axial((x - this.width / 2) / this.scale, (y - this.height / 2) / this.scale);
    return { q: this.q + tile.q, r: this.r + tile.r };
  }
}
