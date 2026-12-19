const repository = 'https://github.com/0xAell/Tervain';
const pageSize = 24;
const byId = (id) => document.getElementById(id);
// file: readers cannot fetch JSON or change the current file's query string.
const fieldData = byId('field-index');
const gallery = fieldData ? 'Start.html' : '../showcase/';
const query = () => new URLSearchParams(fieldData ? location.hash.slice(1) : location.search);
const search = byId('search');
const order = byId('order');
const status = byId('status');
const results = byId('results');
const pagination = byId('pagination');
const format = (n) => n.toLocaleString('en-US');
const timestamp = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const fullVersion = /^v?\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/;
const views = {
  main: 'Mainline',
  playable: 'Playable',
  releases: 'Releases',
  experiments: 'Experiments',
  all: 'All',
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function link(text, href, className) {
  const a = element('a', text, className);
  a.href = href;
  return a;
}

function index(entry, edition, experiment) {
  const { version, sha, summary, labels = [], tags = [], branches = [], pr, lineage } = entry;
  // Match whole version tokens so 0.0.11 does not pull in 0.0.1100, or every experiment based on it.
  const aliases = [...labels, ...tags].flatMap((name) =>
    name.toLowerCase().match(/\d+\.\d+\.\d+(?:[-+][\w.-]+)?/g) ?? []);
  const text = [version, sha, summary, lineage, edition?.name, entry.releaseTitle, ...labels, ...tags, ...branches, pr && '#' + pr]
    .join(' ').toLowerCase();
  return { ...entry, tags, labels, branches, edition, experiment, aliases, text };
}

function matches(row, token) {
  if (fullVersion.test(token)) {
    const value = token.replace(/^v/, '');
    return row.version === value || row.aliases.includes(value);
  }
  const pull = /^(?:#|pr:)(\d+)$/.exec(token);
  if (pull) return row.pr === Number(pull[1]);
  return row.text.includes(token);
}

function renderRow(row) {
  const item = document.createElement('li');
  const { version, date, sha, tags, edition, experiment, summary, branches, labels, pr } = row;
  const identity = element('div', '', 'identity');
  identity.append(element('code', version), element('time', timestamp.format(new Date(date))));
  const description = element('div', '', 'description');
  const name = edition?.name.split(' (')[0];
  description.append(element('h2', name || row.releaseTitle || summary));
  const metadata = element('div', '', 'metadata');
  if (experiment) {
    metadata.append(element('span', row.integrated ? 'Merged in ' + row.integrated : 'Branch experiment'));
  } else if (!edition && row.kind === 'support') {
    metadata.append(element('span', 'Project update'));
  }
  const commit = link(sha.slice(0, 9), repository + '/commit/' + encodeURIComponent(sha), 'commit');
  commit.title = 'View commit ' + sha + ' on GitHub';
  metadata.append(commit);
  if (pr) metadata.append(link('#' + pr, repository + '/pull/' + encodeURIComponent(pr)));
  for (const tag of tags) {
    metadata.append(link(tag, repository + '/releases/tag/' + encodeURIComponent(tag), 'release'));
  }
  if (Number.isSafeInteger(row.picture)) {
    const image = link('View frame', gallery + '#release-' + row.picture, 'release');
    image.setAttribute('aria-label', 'View ' + version + ' in the illustrated archive');
    metadata.append(image);
  }
  const stamps = labels.filter((label) => !label.startsWith('tag:') && label !== version);
  if (stamps.length) metadata.append(element('span', 'Package ' + stamps.join(' · ')));
  description.append(metadata);
  if (edition || row.releaseTitle) description.append(element('p', summary, 'note'));
  if (branches.length === 1) {
    description.append(element('p', 'Branch · ' + branches[0], 'note'));
  } else if (branches.length > 1) {
    const box = element('details', '', 'note');
    box.append(element('summary', format(branches.length) + ' branches'),
      element('p', branches.join(' · ')));
    description.append(box);
  }
  item.append(identity, description);
  if (edition && /^\/Tervain\/[A-Za-z0-9./_-]*$/.test(edition.route) && !edition.route.includes('..')) {
    const local = fieldData && edition.version === fieldData.dataset.version;
    const route = local ? fieldData.dataset.game : fieldData ? new URL(edition.route, 'https://0xaell.github.io').href : edition.route;
    const play = link(fieldData && !local ? 'Play online ↗' : 'Play', route, 'action play');
    play.setAttribute('aria-label', 'Play ' + name);
    item.append(play);
  } else if (tags.length) {
    item.append(link('Release ↗', repository + '/releases/tag/' + encodeURIComponent(tags[0]), 'action'));
  } else {
    const tree = link('Source ↗', repository + '/tree/' + encodeURIComponent(sha), 'action source');
    tree.setAttribute('aria-label', 'Source for ' + version);
    item.append(tree);
  }
  return item;
}

function start({ main, experiments, editions }) {
  const games = new Map(editions.map((game) => [game.version, game]));
  const builds = main.map((entry) => index(entry, games.get(entry.version), false));
  const branches = experiments.map((entry) => index(entry, null, true));
  const archive = {
    main: builds,
    experiments: branches,
    releases: builds.filter((entry) => entry.tags.length),
    playable: builds.filter((entry) => entry.edition),
    all: [...builds, ...branches].sort((a, b) => a.date.localeCompare(b.date)),
  };
  byId('intro').textContent = builds[0].version + ' – ' + builds.at(-1).version +
    '  ·  ' + format(archive.all.length) + ' revisions across all branches';
  const tabs = new Map();
  for (const [view, label] of Object.entries(views)) {
    const button = element('button', label);
    button.append(' ', element('span', format(archive[view].length)));
    button.onclick = () => update({ view, page: 1 });
    byId('filters').append(button);
    tabs.set(view, button);
  }
  byId('tools').hidden = false;

  // URL state allows a filtered view to be shared, refreshed or revisited with Back.
  function update(changes, replace = false) {
    const url = new URL(location.href);
    const params = query();
    for (const [key, value] of Object.entries(changes)) {
      if (!value || (key === 'page' && value === 1) || (key === 'order' && value === 'newest')) {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }
    }
    if (fieldData) url.hash = params.toString();
    else url.search = params.toString();
    history[replace ? 'replaceState' : 'pushState'](null, '', url);
    render();
  }

  function goToPage(page) {
    update({ page });
    status.focus({ preventScroll: true });
    status.scrollIntoView({ block: 'start' });
  }

  function render() {
    const params = query();
    // A hand-written URL can use a literal +, decoded as a space by URLSearchParams.
    const q = (params.get('q') || '').replace(/^(0\.0\.\d+) exp\./, '$1+exp.').slice(0, search.maxLength);
    const view = tabs.has(params.get('view')) ? params.get('view') : q.trim() ? 'all' : 'main';
    for (const [key, button] of tabs) button.setAttribute('aria-pressed', String(key === view));
    if (search.value !== q) search.value = q;
    order.value = params.get('order') === 'oldest' ? 'oldest' : 'newest';
    const tokens = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const rows = archive[view].filter((row) => tokens.every((token) => matches(row, token)));
    if (order.value === 'newest') rows.reverse();
    const exact = tokens.find((token) => fullVersion.test(token));
    if (exact) {
      const tag = exact.startsWith('v') ? exact : 'v' + exact;
      const priority = (entry) => {
        if (entry.version === exact) return 3;
        if (entry.tags.includes(tag)) return 2;
        return 'v' + entry.version === exact ? 1 : 0;
      };
      rows.sort((a, b) => priority(b) - priority(a));
    } else if (tokens.length) {
      const phrase = tokens.join(' ');
      const named = (entry) => entry.releaseTitle?.toLowerCase() === phrase ||
        entry.edition?.name.split(' (')[0].toLowerCase() === phrase;
      rows.sort((a, b) => Number(named(b)) - Number(named(a)));
    }
    const pages = Math.ceil(rows.length / pageSize);
    const requested = Number(params.get('page'));
    const page = Number.isInteger(requested) && requested > 0 && requested <= pages ? requested : 1;
    const first = (page - 1) * pageSize;
    const visible = rows.slice(first, first + pageSize);
    results.replaceChildren(...visible.map(renderRow));
    byId('reset').hidden = !q && view === 'main' && order.value === 'newest' && !params.has('view');
    status.textContent = rows.length ? format(first + 1) + '–' + format(first + visible.length) + ' of ' +
      format(rows.length) + (rows.length === 1 ? ' result' : ' results') : 'No matches. Try another label or filter.';
    pagination.replaceChildren();
    if (pages > 1) {
      const previous = element('button', '← Previous');
      previous.disabled = page === 1;
      previous.onclick = () => goToPage(page - 1);
      const next = element('button', 'Next →');
      next.disabled = page === pages;
      next.onclick = () => goToPage(page + 1);
      const jump = document.createElement('select');
      jump.setAttribute('aria-label', 'Jump to page');
      for (let n = 1; n <= pages; n++) jump.add(new Option('Page ' + n + ' of ' + pages, String(n)));
      jump.value = String(page);
      jump.onchange = () => goToPage(Number(jump.value));
      pagination.append(previous, jump, next);
    }
  }
  search.oninput = () => update({ q: search.value, page: 1 }, true);
  order.onchange = () => update({ order: order.value, page: 1 });
  byId('reset').onclick = () => {
    update({ q: '', view: '', page: 1, order: '' });
    search.focus();
  };
  window.addEventListener('keydown', (event) => {
    if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && event.target !== search) {
      event.preventDefault();
      search.focus();
    }
  });
  window.addEventListener('popstate', render);
  render();
}

async function loadIndex() {
  if (fieldData) return JSON.parse(fieldData.textContent);
  const response = await fetch('./history.json');
  if (!response.ok) throw new Error('Cannot load archive');
  return response.json();
}

loadIndex().then(start).catch(() => {
  byId('tools').hidden = true;
  status.textContent = 'The archive could not load. ';
  status.append(link('Read the ledger on GitHub ↗', repository + '/blob/main/docs/production/version-ledger.md'));
});
