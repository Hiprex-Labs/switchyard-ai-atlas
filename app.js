import { categories, checked, entries, links, routes } from './data.js?v=739adbcc43b0';
import { mountGraph } from './graph.js?v=356ef5f11cf9';

import { cue, arrive, acknowledge, positions, settle, mountStrip } from './motion.js?v=dc1590c895d4';

const $ = id => document.getElementById(id);
const byId = new Map(entries.map(entry => [entry.id, entry]));
function logo(id) {
  return '<img class="product-logo" src="brands/' + byId.get(id).logo + '" width="28" height="28" alt="">';
}
const relations = id => links.filter(link => link.from === id || link.to === id);
const neighbor = (link,id) => byId.get(link.from === id ? link.to : link.from);
const titleSort = (a,b) => a.name.localeCompare(b.name);
const sorted = [...entries].sort(titleSort);
const storeKey = 'switchyard-atlas-v1';
const esc = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const external = (url, label) => '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '<span aria-hidden="true"> ↗</span></a>';
const entryButton = id => '<button class="product-link" data-detail="' + id + '">'
  + logo(id) + '<span>' + esc(byId.get(id).name) + '</span></button>';
const queryIncludes = (query,data) => query.trim().toLowerCase().split(/\s+/).every(word => data.toLowerCase().includes(word));
const state = {category:'all',compare:[],stack:[],detail:null};
try {
  const saved = JSON.parse(localStorage.getItem(storeKey) || '{}');
  for (const [key,max] of [['compare',3],['stack',8]]) {
    if (Array.isArray(saved[key])) state[key] = [...new Set(saved[key].filter(id => byId.has(id)))].slice(0,max);
  }
} catch {}
function persist() {
  try {
    localStorage.setItem(storeKey, JSON.stringify({compare:state.compare,stack:state.stack}));
  } catch {
    const status = $('storage-error');
    status.hidden = false;
    status.textContent = 'This browser could not save your changes. You can still share or export them.';
  }
}
function announce(message) { $('announcement').textContent = message; }

function renderDirectory() {
  const before = $('entries').childElementCount && positions($('entries'));
  const input = $('query').value;
  const sort = $('sort').value;
  const results = entries.filter(entry => (state.category === 'all' || state.category === entry.category)
    && queryIncludes(input,[entry.name,entry.publisher,categories[entry.category],entry.role,entry.surface,entry.summary].join(' ')));
  if (sort === 'curated' && input.trim()) {
    const term = input.trim().toLowerCase();
    const rank = entry => {
      const name = entry.name.toLowerCase();
      if (name === term || entry.id === term) return 4;
      if (name.startsWith(term)) return 3;
      if (name.includes(term)) return 2;
      if (entry.publisher.toLowerCase().includes(term)) return 1;
      return 0;
    };
    results.sort((a,b) => rank(b)-rank(a));
  }
  if (sort === 'name') results.sort(titleSort);
  if (sort === 'publisher') results.sort((a,b) => a.publisher.localeCompare(b.publisher) || titleSort(a,b));
  if (sort === 'links') results.sort((a,b) => relations(b.id).length - relations(a.id).length || titleSort(a,b));
  $('result-count').textContent = results.length + (results.length === 1 ? ' entry' : ' entries');
  $('entries').innerHTML = results.length ? results.map(entry => {
    const chosen = state.compare.includes(entry.id);
    return '<div class="result"><button class="entry-name" data-detail="' + entry.id + '">'
      + logo(entry.id) + '<span><strong>' + esc(entry.name)
      + '</strong><small>' + esc(entry.publisher) + ' · ' + esc(entry.role) + (entry.archived ? ' · Archived' : '') + '</small></span><em>' + esc(categories[entry.category])
      + '</em><span aria-hidden="true">›</span></button><button class="add" data-compare="' + entry.id + '" aria-pressed="' + chosen
      + '" aria-label="Compare ' + esc(entry.name) + '">' + (chosen ? '✓' : '+') + '</button></div>';
  }).join('') : '<p class="empty">No entries match. Try a broader search or choose another category. <a href="https://github.com/Hiprex-Labs/switchyard-ai-atlas/issues/new">Suggest a tool on GitHub (public)</a>.</p>';
  settle($('entries'), before);
  if (before) arrive($('result-count'),3);
}

const options = excluded => sorted.filter(entry => !excluded.includes(entry.id)).map(entry =>
  '<option value="' + entry.id + '">' + esc(entry.name) + '</option>').join('');
function updatePickerLogo(select) {
  const preview = select.previousElementSibling;
  preview.innerHTML = select.value ? logo(select.value) : '';
}

const picker = (id, excluded) => {
  const select = $(id);
  const old = select.value;
  select.innerHTML = options(excluded);
  if (byId.has(old) && !excluded.includes(old)) select.value = old;
  updatePickerLogo(select);
};

const evidenceKinds = {documented:'Documented',conditional:'Conditional',inferred:'Inferred',tested:'Tested',unknown:'Unknown'};
const kindOf = edge => evidenceKinds[edge.kind || 'documented'] || 'Unknown';
const evidenceBetween = ids => links.filter(e => ids.includes(e.from) && ids.includes(e.to));
const edgeMarkup = edge => '<strong>' + esc(kindOf(edge)) + '</strong> · ' + external(edge.source,edge.label)
  + (edge.proof ? '<small class="edge-proof">' + esc(edge.proof) + '</small>' : '');

function renderCompatibility(selected) {
  const pairs = [];
  for (const [i, left] of selected.entries()) {
    for (const right of selected.slice(i + 1)) {
      const evidence = evidenceBetween([left.id,right.id]);
      pairs.push('<li><h3>' + esc(left.name) + ' + ' + esc(right.name) + '</h3>'
        + (evidence.length ? evidence.map(edgeMarkup).join('<br>')
          : '<strong>Unknown</strong> · No pair-specific evidence in this catalog.') + '</li>');
    }
  }
  return '<div class="compatibility"><h2>Workflow compatibility</h2><p>These entries play different roles. Check how they connect, or compare entries from one category to evaluate their alternatives.</p><ul>' + pairs.join('') + '</ul></div>';
}

function renderCompare(ids = state.compare, readOnly = false) {
  const selected = ids.map(id => byId.get(id));
  $('nav-count').textContent = selected.length;
  $('nav-count').hidden = !selected.length;
  $('clear-compare').disabled = !selected.length;
  $('clear-compare').hidden = readOnly;
  $('compare-add').disabled = selected.length >= 3;
  $('compare-add').closest('.compare-picker').hidden = readOnly;
  $('share-compare').disabled = selected.length < 2;
  picker('compare-entry', ids);
  if (!selected.length) {
    $('comparison').innerHTML = '<p class="empty">Choose two or three entries. Three columns keep long facts readable. Mixed selections show workflow compatibility.</p>';
    return;
  }
  const remove = entry => readOnly ? '' : '<button class="remove" data-compare="' + entry.id + '" aria-label="Remove ' + esc(entry.name) + ' from comparison">Remove</button>';
  if (new Set(selected.map(e => e.category)).size > 1) {
    $('comparison').innerHTML = '<div class="compare-chips">' + selected.map(e => '<div>' + entryButton(e.id) + remove(e) + '</div>').join('')
      + '</div>' + renderCompatibility(selected);
    return;
  }
  const fields = [...new Set(selected.flatMap(entry => Object.keys(entry.facts || {})))];
  const axes = [
    ['Role',e=>esc(e.role)], ['Surface',e=>esc(e.surface)], ['Publisher',e=>esc(e.publisher)],
    ...fields.map(k => [k,e=>esc(e.facts?.[k] || 'Unknown')]),
    ['What to check',e=>esc(e.caveat)], ['Evidence',e=>external(e.source,'Primary source')]
  ];
  $('comparison').innerHTML = (selected.length === 1 ? '<p class="empty">Add one more entry for a comparison.</p>' : '')
    + '<label class="stacked-toggle"><input type="checkbox" id="compare-stacked"> Read as cards</label>'
    + '<p class="table-hint">Scroll the table to see all columns.</p><div class="table-scroll" tabindex="0" role="region" aria-label="Comparison table, scroll for more columns on small screens"><table><caption class="sr">Selected entries compared by role, surface, and evidence</caption><thead><tr><th scope="col">Attribute</th>'
    + selected.map(entry => '<th scope="col">' + entryButton(entry.id) + remove(entry) + '</th>').join('')
    + '</tr></thead><tbody>' + axes.map(([label,value]) => {
      const values = selected.map(value);
      const differs = label !== 'Evidence' && new Set(values.filter(v => v !== 'Unknown')).size > 1;
      return '<tr class="' + (differs ? 'differs' : '') + '"><th scope="row">' + esc(label) + '</th>'
        + values.map(value => '<td>' + value + '</td>').join('') + '</tr>';
    }).join('') + '</tbody></table></div>'
    + '<div class="compare-cards" hidden>' + selected.map(e => '<article><h2>' + entryButton(e.id) + '</h2>' + remove(e)
      + '<dl>' + axes.map(([label,value]) => '<dt>' + esc(label) + '</dt><dd>' + value(e) + '</dd>').join('') + '</dl></article>').join('') + '</div>';
  $('compare-stacked').addEventListener('change', event => {
    const stacked = event.target.checked;
    $('comparison').querySelector('.table-scroll').hidden = stacked;
    $('comparison').querySelector('.table-hint').hidden = stacked;
    $('comparison').querySelector('.compare-cards').hidden = !stacked;
  });
}


function toggleCompare(id) {
  const entry = byId.get(id);
  if (!entry) return;
  if (state.compare.includes(id)) {
    state.compare = state.compare.filter(item => item !== id);
    announce(entry.name + ' removed from comparison.');
  } else if (state.compare.length < 3) {
    state.compare.push(id);
    announce(entry.name + ' added to comparison.');
  } else {
    announce('Comparison is full. Remove one of the three selected entries first.');
    const focused = document.activeElement;
    if (focused?.matches('[data-compare]')) {
      focused.dataset.full = '';
      focused.textContent = 'Full';
      clearTimeout(focused.resetLabel);
      focused.resetLabel = setTimeout(() => {
        if (!focused.hasAttribute('data-full')) return;
        delete focused.dataset.full;
        focused.textContent = focused.matches('.add') ? '+' : 'Add to comparison';
      },1200);
    }
    return;
  }
  persist();
  updateSelection();
  return true;
}

function updateSelection() {
  for (const button of $('entries').querySelectorAll('[data-compare]')) {
    const chosen = state.compare.includes(button.dataset.compare);
    if (button.getAttribute('aria-pressed') === String(chosen)) continue;
    delete button.dataset.full;
    button.setAttribute('aria-pressed',String(chosen));
    button.textContent = chosen ? '✓' : '+';
    cue(button,[{transform:'scale(.91)'},{transform:'none'}],170);
  }
  const scroll = $('comparison').querySelector('.table-scroll')?.scrollLeft || 0;
  renderCompare();
  const table = $('comparison').querySelector('.table-scroll');
  if (table) table.scrollLeft = scroll;
  arrive($('nav-count'),4);
  if (!$('compare').hidden) arrive($('comparison'),5);
}

function renderRoute(event) {
  const route = routes[$('route').value];
  $('route-body').innerHTML = '<p>' + esc(route.note) + '</p><ol>' + route.steps.map(([id,text]) =>
    '<li><strong>' + esc(text) + '</strong><br>' + entryButton(id) + ' ' + external(byId.get(id).startUrl || byId.get(id).source,'Setup source') + '</li>').join('') + '</ol>';
  if (event) arrive($('route-body'));

}

function components(ids, edges) {
  const remaining = new Set(ids);
  const groups = [];
  for (const root of remaining) {
    const group = [root];
    remaining.delete(root);
    for (const id of group) {
      for (const edge of edges) {
        const next = edge.from === id ? edge.to : edge.to === id ? edge.from : null;
        if (next && remaining.delete(next)) group.push(next);
      }
    }
    groups.push(group);
  }
  return groups;
}
const names = ids => ids.map(id => byId.get(id).name).join(', ');
function renderStack(previous, ids = state.stack, readOnly = false) {
  picker('stack-entry', ids);
  $('stack-add').disabled = ids.length >= 8;
  $('stack-add').closest('.inline').hidden = readOnly;
  $('stack-label').hidden = readOnly;
  $('apply-route').disabled = readOnly;
  for (const id of ['export','export-json','share-stack']) $(id).disabled = !ids.length;
  const direct = evidenceBetween(ids);
  const groups = components(ids,direct.filter(edge => ['Documented','Tested'].includes(kindOf(edge))));
  $('stack-capacity').textContent = (8 - ids.length) + ' of 8 places available. The limit keeps relationship evidence readable.';
  $('stack-body').innerHTML = ids.length ?
    '<ol>' + ids.map(id => '<li>' + entryButton(id) + (readOnly ? '' : '<button data-stack-remove="' + id
      + '" aria-label="Remove ' + esc(byId.get(id).name) + ' from stack">Remove</button>') + '</li>').join('') + '</ol>'
    + '<div class="stack-state"><h3>' + groups.length + (groups.length === 1 ? ' connected group' : ' connected groups') + '</h3>'
    + (groups.length > 1 ? '<p>No documented path joins these groups within this selection. Check the gaps before relying on this stack.</p><ol>' + groups.map(group=>'<li>' + esc(names(group)) + '</li>').join('') + '</ol>' : '')
    + '<h3>Relationship evidence (' + direct.length + ')</h3>'
    + (direct.length ? '<ul>' + direct.map(link => '<li>' + esc(byId.get(link.from).name) + ' ↔ ' + esc(byId.get(link.to).name)
      + ' · ' + edgeMarkup(link) + '</li>').join('') + '</ul>' : '<p>Unknown. No pair-specific evidence for the selected entries.</p>') + '</div>'
    : '<p class="empty">Add entries or import a workflow route to start.</p>';
  if (!previous || $('workbench').hidden) return;
  let delay = 0;
  for (const row of $('stack-body').querySelectorAll(':scope > ol > li')) {
    if (previous.includes(row.querySelector('[data-detail]').dataset.detail)) continue;
    arrive(row,6,delay);
    delay += 34;
  }
  acknowledge($('stack-body').querySelector('.stack-state,.empty'));
}

function addStack(ids) {
  const wanted = [...new Set([...state.stack,...ids.filter(id => byId.has(id))])];
  if (wanted.length > 8) {
    announce('The stack holds eight entries. Remove an entry to make room.');
    return;
  }
  const previous = state.stack;
  state.stack = wanted;
  persist();
  renderStack(previous);
  announce('Stack updated. ' + wanted.length + ' entries.');
}

function downloadStack(json = false) {
  const ids = preview?.route === 'workbench' ? preview.ids : state.stack;
  const stackLinks = () => evidenceBetween(ids);
  const groups = components(ids, stackLinks().filter(edge => ['Documented','Tested'].includes(kindOf(edge))));
  const body = ['# Switchyard stack', '', 'Source review date: ' + checked, '',
    ...ids.map(id => {
      const entry = byId.get(id);
      return '- [' + entry.name + '](' + entry.source + ') · ' + entry.role;
    }), '', '## Connected groups', '', ...groups.map(group => '- ' + names(group)), '', '## Relationship evidence', '',
    ...stackLinks().map(link => '- ' + byId.get(link.from).name + ' ↔ ' + byId.get(link.to).name
      + ' · ' + kindOf(link) + ' · [' + link.label + '](' + link.source + ')'),
    '', 'Check compatibility and access separately for your versions and environment.', ''].join('\n');
  const url = URL.createObjectURL(new Blob([json ? JSON.stringify({schemaVersion:1, entries:ids, groups, relationships:stackLinks()},null,2) : body], {type:json ? 'application/json' : 'text/markdown;charset=utf-8'}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = json ? 'switchyard-stack.json' : 'switchyard-stack.md';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce('Stack exported.');
}

function renderLedger(event) {
  const input = $('evidence-query').value;
  const records = $('evidence-type').value === 'entry'
    ? sorted.map(e => [e.name,e.publisher,e.source,e.id])
    : links.map(e => [byId.get(e.from).name + ' ↔ ' + byId.get(e.to).name,e.label,e.source]);
  const matching = records.filter(record => queryIncludes(input, record.join(' ')));
  $('ledger').innerHTML = matching.length ? '<ul class="ledger">' + matching.map(([name,meta,url,id]) => '<li><strong>'
    + (id ? logo(id) : '') + esc(name) + '</strong><small>' + esc(meta) + '</small>' + external(url,'Primary source') + '</li>').join('') + '</ul>'
    : '<p class="empty">No evidence matches your search.</p>';
  if (event) arrive($('ledger'),3);
}

const themeButton = $('theme');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
let theme;
try { theme = localStorage.getItem('switchyard-theme'); } catch {}
function renderTheme() {
  const dark = theme ? theme === 'dark' : systemTheme.matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  themeButton.setAttribute('aria-pressed',String(dark));
}
themeButton.addEventListener('click', () => {
  theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('switchyard-theme',theme); } catch {}
  renderTheme();
});
systemTheme.addEventListener('change',renderTheme);
renderTheme();

const dialog = $('detail');
function showDetail(id) {
  const entry = byId.get(id);
  if (!entry) return;
  state.detail = id;
  const adjacent = relations(id);
  const compareAction = state.compare.includes(id) ? 'Remove from comparison' : 'Add to comparison';
  $('detail-body').innerHTML = '<h2 id="detail-title">' + logo(id) + esc(entry.name) + '</h2><p>' + esc(entry.summary) + '</p><dl>'
    + '<dt>Publisher</dt><dd>' + esc(entry.publisher) + '</dd><dt>Surface</dt><dd>' + esc(entry.surface)
    + '</dd><dt>What to check</dt><dd>' + esc(entry.caveat) + '</dd>' + Object.entries(entry.facts || {}).map(([label,value]) => '<dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd>').join('') + '</dl>'
    + '<p class="record-source">' + external(entry.source,'Open primary source') + ' <time datetime="' + esc(entry.reviewed || checked) + '">Reviewed ' + esc(entry.reviewed || checked) + '</time></p>'
    + (entry.start ? '<p class="detail-start"><strong>First step</strong> · ' + external(entry.startUrl || entry.source,entry.start) + '</p>' : '')
    + '<p><a href="entries/' + id + '/">Permanent entry &amp; source references</a></p>'
    + (entry.sources?.length ? '<ul class="entry-sources">' + entry.sources.map(([label,url])=>'<li>' + external(url,label) + '</li>').join('') + '</ul>' : '')
    + (preview ? '' : '<div class="detail-actions"><button aria-pressed="' + state.compare.includes(id) + '" data-compare="' + id + '">' + compareAction + '</button>'
    + '<button data-stack-add="' + id + '"' + (state.stack.includes(id) ? ' disabled' : '') + '>'
    + (state.stack.includes(id) ? 'In your stack' : 'Add to stack') + '</button></div>')
    + '<h3 class="relation-title">Documented connections (' + adjacent.length + ')</h3>'
    + (adjacent.length ? '<ul>' + adjacent.map(link => '<li>' + entryButton(neighbor(link,id).id)
      + '<div class="relation-evidence">' + edgeMarkup(link) + '</div></li>').join('') + '</ul>'
      : '<p>No connections are documented for this entry in the atlas.</p>')
    + '<h3 class="relation-title">Similar entries</h3><div class="compare-chips">' + sorted.filter(e=>e.category===entry.category && e.id!==id).slice(0,4).map(e=>entryButton(e.id)).join('') + '</div>';
  if (!dialog.open) dialog.showModal();
  else {
    $('close-detail').focus();
    arrive($('detail-body'),5);
  }
  dialog.scrollTop = 0;
}

let preview = null;
const previewKey = route => route === 'compare' ? 'compare' : 'stack';

function loadPreview(route, params) {
  const pane = $('shared-' + route);
  const ids = params.getAll('id');
  const valid = ids.length >= (route === 'compare' ? 2 : 1)
    && ids.length <= (route === 'compare' ? 3 : 8) && new Set(ids).size === ids.length && ids.every(id => byId.has(id));
  preview = pane && valid ? {route, ids} : null;
  if (!pane) return;
  pane.hidden = !params.has('id');
  if (pane.hidden) return;
  pane.querySelector('p').textContent = valid
    ? 'Shared preview · ' + ids.map(id => byId.get(id).name).join(', ') + '. Your saved selection is unchanged.'
    : 'This link has unknown, duplicate, missing or excess entries. Your saved selection is unchanged.';
  pane.querySelector('[data-accept]').hidden = !valid;
}

async function share(route) {
  const ids = preview?.route === route ? preview.ids : state[previewKey(route)];
  if (ids.length < (route === 'compare' ? 2 : 1)) return;
  const url = new URL(location.href);
  const params = new URLSearchParams(ids.map(id => ['id',id]));
  url.hash = route + '?' + params;
  const field = $('share-url');
  field.value = url.href;
  $('share-dialog').showModal();
  field.select();
}

$('share-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('share-url').value);
    $('share-status').textContent = 'Copied.';
  } catch {
    $('share-url').select();
    $('share-status').textContent = 'Select and copy the address.';
  }
});
$('share-close').addEventListener('click', () => $('share-dialog').close());
for (const route of ['compare','workbench']) {
  $('share-' + previewKey(route)).addEventListener('click', () => {
    $('share-status').textContent = '';
    share(route);
  });
  const pane = $('shared-' + route);
  pane.querySelector('[data-accept]').addEventListener('click', () => {
    if (preview?.route !== route) return;
    state[previewKey(route)] = [...preview.ids];
    persist();
    updateSelection();
    location.hash = route;
  });
  pane.querySelector('[data-dismiss]').addEventListener('click', () => { location.hash = route; });
}

function syncDirectoryURL() {
  const params = new URLSearchParams();
  if (state.category !== 'all') params.set('category',state.category);
  if ($('query').value.trim()) params.set('q',$('query').value.trim());
  if ($('sort').value !== 'curated') params.set('sort',$('sort').value);
  if (params.size || /^(#directory|#models)/.test(location.hash)) {
    const wasMap = !$('map').hidden;
    const target = '#directory' + (params.size ? '?' + params : '');
    if (location.hash !== target) {
      if (wasMap) history.pushState(null,'',target);
      else history.replaceState(null,'',target);
    }
    $('map').hidden = true;
    $('quick-search').hidden = true;
    const title = $('directory-title');
    if (title.tagName !== 'H1') {
      const heading = document.createElement('h1');
      heading.id = title.id;
      heading.textContent = title.textContent;
      title.replaceWith(heading);
    }
    document.querySelector('nav [aria-current]')?.removeAttribute('aria-current');
    document.querySelector('nav a[href="#directory"]').setAttribute('aria-current','page');
    lastRoute = 'directory';
  }
}


const regions = ['map','directory','compare','workbench','evidence'];
function filterCategory(category) {
  state.category = category;
  for (const filter of $('filters').children) {
    filter.setAttribute('aria-pressed',String(filter.dataset.category === category));
  }
  renderDirectory();
}

let lastRoute;
function navigate() {
  const [requested, query = ''] = location.hash.slice(1).split('?',2);
  const params = new URLSearchParams(query);
  const section = requested === 'models' ? 'directory' : requested;
  const route = regions.includes(section) ? section : 'map';
  for (const id of regions) $(id).hidden = route === 'map' ? !['map','directory'].includes(id) : id !== route;
  $('quick-search').hidden = route === 'directory';
  if (route === 'directory' || route === 'map') {
    $('query').value = (params.get('q') || '').slice(0,200);
    $('sort').value = ['name','publisher','links'].includes(params.get('sort')) ? params.get('sort') : 'curated';
    const category = params.get('category');
    filterCategory(requested === 'models' ? 'model' : Object.hasOwn(categories,category) ? category : 'all');
    if (requested === 'models') syncDirectoryURL();
  }
  loadPreview(route,params);
  if (route === 'compare') renderCompare(preview?.ids ?? state.compare,!!preview);
  if (route === 'workbench') renderStack(null,preview?.ids ?? state.stack,!!preview);
  const headings = [$('directory-title'),...document.querySelectorAll('.guide-title')];
  for (const [index,element] of headings.entries()) {
    const level = (route === 'directory' ? 1 : 2) + Number(index > 0);
    const tag = 'H' + level;
    if (element.tagName !== tag) {
      const heading = document.createElement(tag);
      for (const {name,value} of element.attributes) heading.setAttribute(name,value);
      heading.textContent = element.textContent;
      element.replaceWith(heading);
    }
  }
  document.title = route === 'map' ? 'Switchyard — An atlas for building with AI' : $(route + '-title').textContent + ' | Switchyard';
  for (const anchor of document.querySelectorAll('nav a')) {
    if (anchor.hash === '#' + route) anchor.setAttribute('aria-current','page');
    else anchor.removeAttribute('aria-current');
  }
  if (section === route) window.scrollTo(0,0);
  if (route !== lastRoute) {
    const heading = $(route).querySelector('.section-head,.intro');
    arrive(heading, lastRoute ? 6 : 9);
    lastRoute = route;
  }
}
function openSearch() {
  if ($('directory').hidden || !$('map').hidden) {
    history.pushState(null,'','#directory');
    navigate();
  }
  $('query').focus();
}
$('filters').innerHTML = Object.entries(categories).map(([id,label]) => '<button data-category="' + id + '" aria-pressed="' + (id === 'all') + '">' + esc(label) + '<span class="filter-count" aria-hidden="true">' + (id === 'all' ? entries.length : entries.filter(e=>e.category===id).length) + '</span></button>').join('');
$('route').innerHTML = Object.entries(routes).map(([id,route]) => '<option value="' + id + '">' + esc(route.name) + '</option>').join('');
$('recommend-goal').innerHTML = $('route').innerHTML;
$('recommend-form').addEventListener('submit',event => {
  event.preventDefault();
  const goal = $('recommend-goal').value;
  const local = $('recommend-privacy').value === 'local';
  const beginner = $('recommend-experience').value === 'new';
  const paid = $('recommend-budget').value === 'paid';
  const environment = $('recommend-env').value;
  const result = $('recommend-result');
  let routeId = goal;
  if (local && goal !== 'browser') routeId = 'local';
  else if (goal === 'external' && (!paid || environment === 'terminal')) routeId = 'docs';
  if (!local && beginner && environment === 'editor' && paid && goal === 'docs') routeId = 'external';
  const route = routes[routeId];
  const advice = [];
  if (local) advice.push(goal === 'browser' ? 'Run the browser automation locally. Any AI client you attach must also use local inference.' : 'The local workflow avoids hosted inference. Downloading models and browsing documentation may still use the network.');
  if (beginner) advice.push('Start with the first step and verify it before combining tools.');
  else advice.push('Pin versions and run a small integration test before using real data.');
  if (environment === 'editor') advice.push('Run CLI steps in your editor’s integrated terminal. Check plug-in compatibility before pairing an editor with an agent.');
  if (environment === 'terminal') advice.push('Use the linked CLI setup for each step where available.');
  if (!paid) advice.push('Use local or free tooling where available. Check model-provider and hosting charges before enabling an API.');
  if (routeId !== goal) advice.push(local ? 'This is a privacy-first starting point. Verify your original goal separately.' : 'This route better matches the chosen environment or budget. Check service access before starting.');
  result.textContent = route.name + '. ' + advice.join(' ');
  $('route').value = routeId;
  resetApply();
  renderRoute(event);
  if (!preview) $('apply-route').focus({preventScroll:true});
});
$('model-list').innerHTML = entries.filter(entry => entry.category === 'model' && !entry.archived).map(entry => {
  const name = esc(entry.name);
  return '<button class="product-link" data-detail="' + entry.id + '" title="' + name + '">'
    + logo(entry.id) + '<span>' + name + '</span></button>';
}).join('');
mountStrip();
$('total-count').textContent = entries.length;
$('link-count').textContent = links.length;
for (const [id,type] of [['query','input'],['sort','change']]) $(id).addEventListener(type,() => { syncDirectoryURL(); renderDirectory(); });
$('quick-search').addEventListener('click',openSearch);
for (const select of [$('compare-entry'),$('stack-entry')]) {
  select.addEventListener('change', () => {
    updatePickerLogo(select);
    arrive(select.previousElementSibling.firstElementChild,3);
  });
}
$('compare-add').addEventListener('click',() => toggleCompare($('compare-entry').value));
$('clear-compare').addEventListener('click',() => {
  state.compare = [];
  persist();
  updateSelection();
  $('compare-entry').focus();
});
$('route').addEventListener('change',renderRoute);
const apply = $('apply-route');
function resetApply() {
  clearTimeout(apply.resetLabel);
  apply.classList.remove('confirmed');
  apply.textContent = 'Add route to stack';
}
$('route').addEventListener('change',resetApply);
apply.addEventListener('click',() => {
  resetApply();
  const ids = routes[$('route').value].steps.map(([id]) => id);
  const oldLength = state.stack.length;
  addStack(ids);
  const added = state.stack.length - oldLength;
  const complete = ids.every(id => state.stack.includes(id));
  apply.classList.toggle('confirmed',complete);
  apply.textContent = added ? added + ' added to stack' : complete ? 'Already in stack' : 'Make room in stack';
  apply.resetLabel = setTimeout(resetApply,1800);
});
$('stack-add').addEventListener('click',() => addStack([$('stack-entry').value]));
$('export').addEventListener('click',()=>downloadStack());
$('export-json').addEventListener('click',()=>downloadStack(true));
$('evidence-query').addEventListener('input',renderLedger);
$('evidence-type').addEventListener('change',renderLedger);
$('close-detail').addEventListener('click',() => dialog.close());
dialog.addEventListener('close',() => {
  state.detail = null;
  if (returnFocus?.isConnected) returnFocus.focus();
  returnFocus = null;
});
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  $('main').focus({preventScroll:true});
  $('main').scrollIntoView({block:'start'});
});
window.addEventListener('hashchange', navigate);
document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !dialog.open
    && !event.target.matches?.('input,textarea,select,[contenteditable="true"]')) {
    event.preventDefault();
    openSearch();
  }
});
let returnFocus;
document.addEventListener('click',event => {
  const button = event.target.closest('button');
  if (!button) return;
  const {category,detail,compare,stackAdd,stackRemove} = button.dataset;
  if (category) {
    if (location.hash === '#models' && category !== 'model') {
      history.replaceState(null, '', '#directory');
    }
    filterCategory(category);
    syncDirectoryURL();
  }
  if (detail) {
    if (!dialog.open) {
      returnFocus = button.closest('[aria-hidden]') ? document.querySelector('.model-strip > a') : button;
    }
    showDetail(detail);
  }
  if (compare) {
    if (!toggleCompare(compare)) return;
    if (dialog.open) {
      const selected = state.compare.includes(compare);
      button.textContent = selected ? 'Remove from comparison' : 'Add to comparison';
      button.setAttribute('aria-pressed',String(selected));
    }
    else if (!button.isConnected) {
      ($('entries').querySelector('[data-compare="' + compare + '"]')?.closest('section:not([hidden])')
        ? $('entries').querySelector('[data-compare="' + compare + '"]') : $('compare-entry')).focus();
    }
  }
  if (stackAdd) {
    addStack([stackAdd]);
    if (state.stack.includes(stackAdd)) {
      button.textContent = 'In your stack';
      button.disabled = true;
      acknowledge(button);
    } else {
      button.textContent = 'Stack full';
    }
  }
  if (stackRemove) {
    const previous = state.stack;
    state.stack = state.stack.filter(id => id !== stackRemove);
    persist();
    renderStack(previous);
    $('stack-entry').focus();
  }
});
mountGraph(byId,id => {
  returnFocus = $('graph-detail');
  showDetail(id);
});
renderCompare();
renderRoute();
renderStack();
renderLedger();
navigate();
