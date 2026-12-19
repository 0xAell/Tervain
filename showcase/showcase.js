const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const films = {
  tidebound: { name: 'The Tidebound', dir: 'tidebound' },
  mill: { name: 'The Mill at One', dir: 'mill' },
  'six-journeys': { name: 'Six Journeys', dir: 'journeys' },
};

// The field edition embeds the same captions for file: browsers that block sibling tracks.
// The packager fills this constant from the three known media files.
// No browser text or URL is read back to construct media destinations.
const localFilms = {};
for (const film of Object.values(localFilms)) {
  film.track = URL.createObjectURL(new Blob([film.captions], { type: 'text/vtt' }));
}

const cinema = $('#cinema');
const viewer = $('#viewer');
const player = cinema.querySelector('video');
const filter = $('#filter');
const chapter = filter.elements.namedItem('chapter');
const search = filter.elements.namedItem('q');
const frames = $$('.plate');
const text = frames.map((frame) => frame.textContent.toLowerCase().replace(/\s+/g, ' '));
let selection = frames;
let active = null;

function filterFrames() {
  const keywords = search.value.toLowerCase().trim().split(/\s+/);
  selection = frames.filter((frame, i) => {
    const inChapter = !chapter.value || frame.dataset.chapter === chapter.value;
    frame.hidden = !(inChapter && keywords.every((keyword) => text[i].includes(keyword)));
    return !frame.hidden;
  });
  filter.querySelector('output').value = selection.length
    ? selection.length + (selection.length === 1 ? ' frame' : ' frames')
    : 'No matching frames';
  filter.querySelector('button').hidden = !(chapter.value || search.value);
}

filter.hidden = false;
filter.addEventListener('input', filterFrames);
filter.addEventListener('reset', () => requestAnimationFrame(filterFrames));
filter.addEventListener('submit', (e) => {
  e.preventDefault();
  selection[0]?.querySelector('a').focus();
});
filterFrames();

// A modal opened from the page occupies one history entry. Stepping between
// plates replaces that entry, so Back always returns to the filtered list.
function open(id) {
  history.pushState({ media: id }, '', '#' + id);
  route(true);
}

function close(dialog) {
  if (dialog === cinema) player.pause();
  dialog.close();
  if (history.state?.media) history.back();
  else history.replaceState(null, '', location.href.split('#')[0]);
}

function showFilm(id, start) {
  const film = films[id];
  const base = './media/' + film.dir + '/' + id;
  const src = base + '.mp4';
  if (player.getAttribute('src') !== src) {
    $('#film-title').textContent = film.name;
    $('#notes').href =
      localFilms[id]?.notes ??
      'https://github.com/0xAell/Tervain/blob/main/docs/media/' + film.dir + '/SOURCES.md';
    $('#download').href = src;
    player.poster = base + '-poster.jpg';
    const track = document.createElement('track');
    track.kind = 'captions';
    track.srclang = 'en';
    track.label = 'English';
    track.src = localFilms[id]?.track ?? base + '.vtt';
    player.replaceChildren(track);
    player.src = src;
  }
  if (!cinema.open) cinema.showModal();
  if (start) {
    if (player.ended) player.currentTime = 0;
    // The platform can require a second gesture, particularly on mobile.
    player.play().catch(() => {});
  }
}

function showFrame(frame) {
  if (frame.hidden) {
    search.value = '';
    chapter.value = '';
    filterFrames();
  }
  active = frame;
  const ordinal = selection.indexOf(frame);
  const img = frame.querySelector('img').cloneNode();
  img.loading = 'eager';
  const title = frame.querySelector('h3').cloneNode(true);
  title.id = 'frame-title';
  const body = frame.querySelector('.explanation').cloneNode(true);
  const link = document.createElement('a');
  link.href = img.src;
  link.setAttribute('aria-label', 'Open image at full size');
  link.append(img);
  $('.details').replaceChildren(link, title, body);
  $('#ordinal').textContent =
    '0.0.' + frame.dataset.build + '　 ·　 ' + (ordinal + 1) + ' / ' + selection.length;
  for (const button of $$('[data-shift]')) button.hidden = selection.length === 1;
  if (!viewer.open) viewer.showModal();
  viewer.scrollTop = 0;
}

function route(start = false) {
  const id = location.hash.slice(1);
  const film = Object.hasOwn(films, id);
  const frame = frames.find((f) => id === 'release-' + f.dataset.build);
  if (!film && cinema.open) {
    player.pause();
    cinema.close();
  }
  if (!frame && viewer.open) viewer.close();
  if (film) showFilm(id, start);
  if (frame) showFrame(frame);
}

function shiftFrame(n) {
  if (!active || selection.length < 2) return;
  const next = selection[(selection.indexOf(active) + n + selection.length) % selection.length];
  const id = 'release-' + next.dataset.build;
  history.replaceState(history.state?.media ? { media: id } : null, '', '#' + id);
  showFrame(next);
}

for (const link of $$('a[data-film], a.expand')) {
  const id = link.dataset.film || 'release-' + link.closest('.plate').dataset.build;
  link.setAttribute('href', '#' + id);
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.shiftKey || event.altKey || event.ctrlKey) return;
    event.preventDefault();
    open(id);
  });
}
for (const modal of [viewer, cinema]) {
  modal.querySelector('[data-close]').addEventListener('click', () => close(modal));
  modal.addEventListener('cancel', (e) => {
    e.preventDefault();
    close(modal);
  });
  modal.addEventListener('click', (e) => {
    if (e.target !== modal) return;
    const { top, bottom, left, right } = modal.getBoundingClientRect();
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) close(modal);
  });
}
for (const btn of $$('[data-shift]'))
  btn.addEventListener('click', () => shiftFrame(Number(btn.dataset.shift)));
viewer.addEventListener('keydown', (event) => {
  if (event.altKey || event.metaKey || event.shiftKey || event.ctrlKey) return;
  if (event.key === 'ArrowLeft') shiftFrame(-1);
  if (event.key === 'ArrowRight') shiftFrame(1);
});
window.addEventListener('hashchange', () => route());
window.addEventListener('pageshow', () => {
  filterFrames();
  route();
});
route();

// The two pictures are actual game captures. Clip the upper one instead of
// cross-fading to keep the registration of landmarks easy to inspect.
const places = {
  lantern: [
    'The bare pier points at a red-sailed ship.',
    'A tide clock rises beyond the lights of the timber pier.',
    $('#pair-description').textContent,
  ],
  quay: [
    'A dirt climb behind two houses.',
    'Pennants and steps rise to the gates above the freight pier.',
    'Turn inland. The pennants mark a straight climb past the harbourmaster to the gate. Iselde is waiting inside.',
  ],
  market: [
    'Plain awnings face a wide square.',
    'A cobbled aisle passes the market stalls and fruit planters.',
    'The stalls keep their footprint. Stripes, bins and a paved aisle give you a way to describe where to meet. Look for the red flags beyond the stalls.',
  ],
  arch: [
    'Low walls along a bare square in Sunmere.',
    'Palms, lanterns and fruit carts fill the square below the palace.',
    'In Halcyra, look past the palms to the palace wall. The same route through the market still leads there.',
  ],
};
const amount = $('#compare-amount');
function reveal() {
  $('.pair').style.setProperty('--amount', amount.value + '%');
  amount.setAttribute(
    'aria-valuetext',
    amount.value + '% Accord, ' + (100 - Number(amount.value)) + '% Tidebound',
  );
}
amount.addEventListener('input', reveal);
reveal();
for (const button of $$('[data-view]'))
  button.addEventListener('click', async () => {
    for (const option of $$('[data-view]')) option.setAttribute('aria-pressed', String(option === button));
    const key = button.dataset.view;
    const [before, after, note] = places[key];
    const links = $$('.study figcaption a');
    const src = ['1191', '1198'].map((build) => 'media/tidebound/' + build + '-' + key + '.jpg');
    const images = src.map((url) => {
      const img = new Image();
      img.src = url;
      return img;
    });
    // Keep both complete views on screen until the requested pair is ready.
    try {
      await Promise.all(images.map((img) => img.decode()));
    } catch {
      if (button.getAttribute('aria-pressed') === 'true')
        $('#pair-description').textContent = 'This pair could not load. Select the view again to retry.';
      return;
    }
    if (button.getAttribute('aria-pressed') !== 'true') return;
    for (const [i, selector] of ['#old-shore', '#new-shore'].entries()) {
      const img = $(selector);
      img.src = links[i].href = src[i];
      img.alt = i ? 'The Tidebound. ' + after : 'The Sundered Accord. ' + before;
    }
    $('#pair-description').textContent = note;
  });
