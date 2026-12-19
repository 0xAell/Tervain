// Each position, arrival time, camera frame and save belongs to the same
// playthrough. Routes drawn between towns are reconstructions from the game.
const $ = (selector) => document.querySelector(selector);
const { chart, record, chapters, entries } = JSON.parse($('#evidence').textContent);
const { points, stops } = record;
const map = $('#map');
const range = $('input[type=range]');
const overview = [
  [382, 528, 'Rillmarch'],
  [624, 69, 'The Saltreach'],
  [1136, 103, 'The Ember Reach'],
  [1383, 722, 'Skyreach'],
  [1120, 1173, 'Sunmere'],
  [521, 888, 'Lanternfen'],
  [800, 689, 'Moot Isle'],
];
const two = (i) => String(i).padStart(2, '0');
const chaptersNav = [];
let active = 0;
let zoom = false;

function tag(parent, name, attrs, text = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [field, value] of Object.entries(attrs)) node.setAttribute(field, value);
  if (text) node.textContent = text;
  parent.append(node);
  return node;
}

const pin = (p) => [800 + p.x / 20, 600 + p.z / 20];
const route = (parent, path, kind, width = 1) => {
  if (path.length < 4) return;
  const line = { points: path.join(' '), 'stroke-width': width };
  tag(parent, 'polyline', { ...line, class: 'shadow', 'stroke-width': width * 1.85 });
  tag(parent, 'polyline', { ...line, class: kind });
};
let grid = '';
for (let i = 100; i < 1600; i += 100) grid += 'M' + i + ' 0v1200';
for (let i = 100; i < 1200; i += 100) grid += 'M0 ' + i + 'h1600';
$('#grid').setAttribute('d', grid);
for (const stream of chart.streams)
  tag($('#geography'), 'polyline', { class: 'river', points: stream.join(' ') });
for (const road of chart.roads) tag($('#geography'), 'polyline', { class: 'road', points: road.join(' ') });
const linkByStop = new Map(chart.link.map((l) => [l.index, l]));
const segments = [];
let segment = [];
for (let i = 0; i < points.length; i++) {
  const [x, y] = pin(points[i]),
    leg = linkByStop.get(i);
  if (leg) {
    if (segment.length >= 4) segments.push({ kind: 'walk', index: i - 1, line: segment });
    segments.push(leg);
    segment = [];
  }
  segment.push(x, y);
  if (points[i].kind === 'stop') {
    if (segment.length >= 4) segments.push({ kind: 'walk', index: i, line: segment });
    segment = [x, y];
  }
}

function plot(i) {
  const overlay = $('#journey'),
    type = $('#labels');
  overlay.replaceChildren();
  type.replaceChildren();
  const [x, y] = pin(stops[i]);
  // Keep the indicator well away from the framing edge. Magnification is
  // fixed, so lengths mean the same thing on every regional detail.
  const scale = zoom ? 4 : 1;
  const l = zoom ? Math.max(0, Math.min(1200, x - 200)) : 0;
  const t = zoom ? Math.max(0, Math.min(900, y - 150)) : 0;
  const frame = (x, y) =>
    'translate(' + (l + x / scale) + ' ' + (t + y / scale) + ') scale(' + 1 / scale + ')';
  map.setAttribute('viewBox', [l, t, 1600 / scale, 1200 / scale].join(' '));
  map.classList.toggle('detail', zoom);
  $('#scale').setAttribute('transform', frame(52, 1136));
  $('#scale text').textContent = zoom ? '1 km' : '4 km';
  $('#compass').setAttribute('transform', frame(107, 143));
  $('#marker').setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + 1 / scale + ')');
  const origin = i ? chart.part[i - 1] : 0,
    here = chart.part[i];
  const trace = tag(overlay, 'g', { opacity: 0.38 });
  const completed = tag(overlay, 'g', {});
  const now = tag(overlay, 'g', {});
  for (const leg of segments) {
    const current = leg.index > origin && leg.index <= here;
    const target = current ? now : leg.index <= here ? completed : trace;
    const width = leg.kind === 'walk' ? 4.8 : 6;
    route(target, leg.line, leg.kind, (width + (current ? 3 : 0)) / scale);
  }
  const label = (x, y, text, kind) => {
    const g = tag(type, 'g', { transform: 'translate(' + x + ' ' + y + ') scale(' + 1 / scale + ')' });
    tag(g, 'text', { class: kind, 'text-anchor': 'middle' }, text);
  };
  for (const [name, cx, cy] of chart.towns) {
    tag(type, 'circle', { cx, cy, r: (zoom ? 9 : 5.7) / scale, 'stroke-width': 3 / scale, class: 'dot' });
    if (!zoom) continue;
    const u = (cx - l) * scale,
      v = (cy - t) * scale;
    const offset = [
      'Greyhowe',
      'Oakhallow',
      'Windhallow',
      'Stiltwater',
      'Caldera Watch',
      'Mirage Wells',
      'Ashquay',
    ].includes(name)
      ? 53
      : -32;
    if (u > 76 && u < 1524 && v > 80 && v < 1110)
      label(Math.min(l + 357, Math.max(l + 43, cx)), cy + offset / scale, name, 'place');
  }
  if (!zoom) for (const [cx, cy, name] of overview) label(cx, cy, name, 'region');
  $('#desc').textContent =
    'Stop ' + (i + 1) + ', ' + entries[i][1] + '. ' + (zoom ? 'Local roads.' : 'All seven islands.');
}

function move(id, bookmark = true) {
  const index = Math.max(0, Math.min(stops.length - 1, id - 1));
  const stop = stops[index];
  active = index;
  const n = two(index + 1),
    file = '../media/atlas/' + n;
  const [_, title, body] = entries[index];
  const when = Math.floor(stop.t) + 450;
  $('#when').textContent =
    'Day ' + (Math.floor(when / 1440) + 1) + '　·　' + two(Math.floor(when / 60) % 24) + ':' + two(when % 60);
  $('#stop').textContent = title;
  $('#story').textContent = body;
  $('#coin').textContent = stop.coin.toLocaleString('en-US') + ' coin';
  $('#level').textContent = 'Level ' + stop.level;
  $('#progress').textContent = chart.readouts[index].done + ' / 8 main quests';
  $('#save').href = file + '.json';
  $('#save').download = 'Tervain-' + n + '.journey.json';
  $('#photo').href = file + '.jpg';
  $('#photo img').src = file + '.jpg';
  $('#photo img').alt = 'Stop ' + n + ' · ' + title + ' in The Tidebound';
  $('.prev').disabled = index === 0;
  $('.next').disabled = index === entries.length - 1;
  $('#counter').textContent = 'Stop ' + n + ' / ' + entries.length;
  range.value = index + 1;
  range.setAttribute('aria-valuetext', n + ' · ' + title);
  range.style.setProperty('--filled', (100 * index) / (entries.length - 1) + '%');
  const chapter = chapters.findLastIndex(([number]) => number <= index + 1);
  chaptersNav.forEach((button, n) => button.setAttribute('aria-pressed', String(n === chapter)));
  plot(index);
  if (bookmark) {
    try {
      history.replaceState(null, '', '#stop-' + n);
    } catch {
      /* Local file viewers may not have a writable history. */
    }
  }
}

for (const [start, name] of chapters) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = name;
  b.addEventListener('click', () => move(start));
  $('.chapters').append(b);
  chaptersNav.push(b);
}
$('.inset').addEventListener('click', (e) => {
  zoom = !zoom;
  e.currentTarget.setAttribute('aria-pressed', String(zoom));
  e.currentTarget.textContent = zoom ? 'All shores' : 'See local roads';
  plot(active);
});
$('.prev').addEventListener('click', () => move(active));
$('.next').addEventListener('click', () => move(active + 2));
range.max = entries.length;
range.addEventListener('input', () => move(range.valueAsNumber));
document.addEventListener('keydown', (event) => {
  if (event.target === range || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    move(event.key === 'ArrowRight' ? active + 2 : active);
  }
});
const address = () => {
  const result = location.hash.match(/^#stop-(\d{1,2})$/);
  if (result) move(Number(result[1]), false);
};
window.addEventListener('hashchange', address);
$('#account').textContent =
  'The log contains ' +
  record.points.length +
  ' positions. Straight lines join walking samples, roughly ' +
  (chart.walk / 1000).toFixed(1) +
  ' km in total. The dashed lines use the game’s routes to connect the recorded endpoints of ' +
  chart.counts.cart +
  ' carts, ' +
  chart.counts.sea +
  ' sea crossings and ' +
  chart.counts.sky +
  ' barge flights.';
move(1, false);
address();
