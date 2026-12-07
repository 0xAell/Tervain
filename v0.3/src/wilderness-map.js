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

  setCourse(course) {
    this.course = [];
    for (let i = 0; i + 1 < course.length; i += 2) this.course.push({ q: course[i], r: course[i + 1] });
    this.chartKey = null;
  }

  sync(state, expanded, wholeRiver = false) {
    if (expanded && wholeRiver && this.course?.length > 1) {
      this.syncRiver(state);
      return;
    }
    if (this.wholeRiver) this.key = null;
    this.wholeRiver = false;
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
      if (expanded) this.label(marker, stop.name, dpi, { stop: stop.id });
    }
    const afloat = state.interior && state.voyage?.form === 'ship';
    for (const island of state.offshore?.islands ?? []) {
      if (!island.known) continue;
      const marker = afloat ? { q: island.waterQ, r: island.waterR } : island;
      const [x, y] = this.point(marker.q, marker.r);
      if (x < 0 || x > width || y < 0 || y > height) continue;
      this.marker(marker, '#afdad2', 3.6 * dpi);
      if (expanded) this.label(marker, island.name, dpi, { island: island.id });
    }
    const target = !state.interior && state.offshore?.sites.find(site => site.id === state.offshore.target);
    if (target?.known) this.marker(target, '#ffbc74', 3.6 * dpi);
    const wagon = axial(state.caravan.x, state.caravan.z);
    if (state.caravan.mode !== 'unbuilt') this.marker(wagon, '#ffab65', 4.2 * dpi);
    this.marker({ q, r }, '#fff4be', 3.2 * dpi);
  }

  syncRiver(state) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpi = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(rect.width * dpi), height = Math.round(rect.height * dpi);
    const stops = (state.trade?.stops ?? []).flatMap(stop =>
      stop.waterQ == null || stop.waterR == null ? [] : [{ ...stop, q: stop.waterQ, r: stop.waterR }]);
    const islands = (state.offshore?.islands ?? []).filter(island => island.known)
      .map(island => ({ ...island, q: island.waterQ, r: island.waterR }));
    const all = [...this.course, ...stops, ...islands];
    const columns = all.map(point => point.q + point.r / 2);
    const rows = all.map(point => point.r);
    const left = Math.min(...columns), right = Math.max(...columns);
    const top = Math.min(...rows), bottom = Math.max(...rows);
    const centerR = (top + bottom) / 2;
    const scale = Math.min((width - 88 * dpi) / Math.max(1, (right - left) * innerDiameter),
      (height - 64 * dpi) / Math.max(1, (bottom - top) * rowHeight));
    Object.assign(this, { width, height, q: (left + right) / 2 - centerR / 2, r: centerR, scale, wholeRiver: true });
    const key = [state.seed, width, height, this.course.length, [...stops, ...islands].map(stop => [stop.q, stop.r])].join('/');
    if (this.chartKey !== key || this.canvas.width !== width || this.canvas.height !== height) {
      this.chartKey = key;
      this.land.width = width;
      this.land.height = height;
      const ctx = this.land.getContext('2d');
      ctx.fillStyle = '#243d36';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#acc2a225';
      ctx.lineWidth = dpi;
      for (let x = 20 * dpi; x < width; x += 24 * dpi) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 20 * dpi; y < height; y += 24 * dpi) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const [index, point] of this.course.entries()) {
        const pixel = this.point(point.q, point.r);
        if (index === 0) ctx.moveTo(...pixel);
        else ctx.lineTo(...pixel);
      }
      ctx.strokeStyle = '#1c6e75';
      ctx.lineWidth = 12 * dpi;
      ctx.stroke();
      ctx.strokeStyle = '#8cc5c7';
      ctx.lineWidth = 2.5 * dpi;
      ctx.stroke();
      if (islands.length) {
        const end = this.course.at(-1);
        const [x, y] = this.point(end.q, end.r);
        const direction = Math.sign(end.r - this.course[0].r) || 1;
        const coastEdge = y - direction * 28 * dpi;
        const sea = ctx.createLinearGradient(0, coastEdge, 0, y + direction * 14 * dpi);
        sea.addColorStop(0, '#29535b00');
        sea.addColorStop(1, '#29535b99');
        ctx.fillStyle = sea;
        ctx.fillRect(0, direction > 0 ? coastEdge : 0, width, direction > 0 ? height - coastEdge : coastEdge);
        ctx.fillStyle = '#bad6cba6';
        ctx.font = `italic 500 ${11 * dpi}px system-ui`;
        ctx.textBaseline = 'top';
        ctx.fillText('Outer coast', Math.min(width - 80 * dpi, x + 18 * dpi), Math.max(24 * dpi, Math.min(height - 18 * dpi, y + direction * 15 * dpi)));
      }
      ctx.font = `500 ${11 * dpi}px system-ui`;
      ctx.fillStyle = '#e0e6cd';
      ctx.textBaseline = 'top';
      ctx.fillText('Charted waterways', 12 * dpi, 12 * dpi);
    }
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(this.land, 0, 0);
    this.hitStops = [];
    for (const stop of stops) {
      const isLead = state.trade?.contract?.target === stop.id;
      this.marker(stop, isLead ? '#ffbc74' : '#b6e4e7', (isLead ? 4.8 : 3.2) * dpi);
      this.label(stop, stop.name, dpi, { stop: stop.id });
    }
    const islandLead = state.offshore?.sites.find(site => site.id === state.offshore.target)?.island;
    for (const island of islands) {
      const tracked = island.id === islandLead;
      this.marker(island, tracked ? '#ffbc74' : '#afdad2', (tracked ? 4.8 : 3.6) * dpi);
      this.label(island, island.name, dpi, { island: island.id });
    }
    const wagon = axial(state.caravan.x, state.caravan.z);
    if (state.caravan.mode !== 'unbuilt') this.marker(wagon, '#ffab65', 4.2 * dpi);
    if (!state.interior) this.marker(state, '#fff4be', 3.2 * dpi);
  }

  label({ q, r }, name, dpi, destination) {
    const [x, y] = this.point(q, r);
    if (x < 0 || x > this.width || y < 0 || y > this.height) return;
    const ctx = this.ctx;
    ctx.font = `${11 * dpi}px system-ui`;
    ctx.textBaseline = 'bottom';
    const width = ctx.measureText(name).width;
    const candidates = [[x + 6 * dpi, y - 3 * dpi], [x - width - 7 * dpi, y - 3 * dpi],
      [x + 6 * dpi, y + 15 * dpi], [x - width - 7 * dpi, y + 15 * dpi]];
    const options = candidates.map(([left, baseline]) => [
      Math.max(3 * dpi, Math.min(this.width - width - 4 * dpi, left)),
      Math.max(18 * dpi, Math.min(this.height - 3 * dpi, baseline)),
    ]);
    const [left, top] = options.find(([left, top]) => this.hitStops.every(({ rect }) =>
      left + width + 4 * dpi < rect[0] || left - 3 * dpi > rect[2] ||
        top + 2 * dpi < rect[1] || top - 15 * dpi > rect[3])) ?? options[0];
    ctx.fillStyle = '#182b25d9';
    ctx.fillRect(left - 2 * dpi, top - 14 * dpi, width + 5 * dpi, 16 * dpi);
    ctx.fillStyle = '#f9eccc';
    ctx.fillText(name, left, top);
    this.hitStops.push({ q, r, destination, x, y, radius: 7 * dpi,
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
    const labels = this.hitStops ?? [];
    const marker = labels.find(({ rect: [left, top, right, bottom] }) => x >= left && x <= right && y >= top && y <= bottom) ??
      labels.find(({ x: cx, y: cy, radius }) => Math.hypot(x - cx, y - cy) <= radius);
    if (marker) return { q: marker.q, r: marker.r, ...marker.destination };
    if (this.wholeRiver) return null;
    const tile = axial((x - this.width / 2) / this.scale, (y - this.height / 2) / this.scale);
    return { q: this.q + tile.q, r: this.r + tile.r };
  }
}
