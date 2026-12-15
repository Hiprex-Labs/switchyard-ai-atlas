import { categories, checked, entries, links, routes } from './data.js?v=abcae7f7ca32';
import { mountGraph } from './graph.js?v=d5032f4de661';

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
  } catch {}
}
function announce(message) { $('announcement').textContent = message; }

function renderDirectory() {
  const input = $('query').value;
  const sort = $('sort').value;
  const results = entries.filter(entry => (state.category === 'all' || state.category === entry.category)
    && queryIncludes(input,[entry.name,entry.publisher,categories[entry.category],entry.role,entry.surface,entry.summary].join(' ')));
  if (sort === 'name') results.sort(titleSort);
  if (sort === 'publisher') results.sort((a,b) => a.publisher.localeCompare(b.publisher) || titleSort(a,b));
  if (sort === 'links') results.sort((a,b) => relations(b.id).length - relations(a.id).length || titleSort(a,b));
  $('result-count').textContent = results.length + (results.length === 1 ? ' entry' : ' entries');
  $('entries').innerHTML = results.length ? results.map(entry => {
    const chosen = state.compare.includes(entry.id);
    return '<div class="result"><button class="entry-name" data-detail="' + entry.id + '">'
      + logo(entry.id) + '<span><strong>' + esc(entry.name)
      + '</strong><small>' + esc(entry.publisher) + ' · ' + esc(entry.role) + '</small></span><em>' + esc(categories[entry.category])
      + '</em><span aria-hidden="true">↗</span></button><button class="add" data-compare="' + entry.id + '" aria-pressed="' + chosen
      + '" aria-label="Compare ' + esc(entry.name) + '">' + (chosen ? '✓' : '+') + '</button></div>';
  }).join('') : '<p class="empty">No entries match. Try a broader search or choose another category.</p>';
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

function renderCompare() {
  const selected = state.compare.map(id => byId.get(id));
  $('nav-count').textContent = selected.length;
  $('nav-count').hidden = !selected.length;
  $('clear-compare').disabled = !selected.length;
  $('compare-add').disabled = selected.length >= 3;
  picker('compare-entry', state.compare);
  if (!selected.length) {
    $('comparison').innerHTML = '<p class="empty">Choose two or three entries to compare. You can also add entries from the directory.</p>';
    return;
  }
  const axes = [
    ['Category', e => esc(categories[e.category])], ['Publisher', e => esc(e.publisher)],
    ['Surface',e => esc(e.surface)], ['Role',e => esc(e.role)], ['What it does',e => esc(e.summary)],
    ['What to check',e => esc(e.caveat)], ['Evidence',e => external(e.source,'Primary source')],
    ['Documented links',e => relations(e.id).length]
  ];
  $('comparison').innerHTML = (selected.length === 1 ? '<p class="empty">Add one more entry for a side-by-side comparison.</p>' : '')
    + '<p class="table-hint">Scroll the table to see all columns.</p><div class="table-scroll" tabindex="0" role="region" aria-label="Comparison table, scroll for more columns on small screens"><table><caption class="sr">Selected entries compared by role, surface, and evidence</caption><thead><tr><th scope="col">Attribute</th>'
    + selected.map(entry => '<th scope="col">' + entryButton(entry.id) + '<button class="remove" data-compare="' + entry.id + '" aria-label="Remove ' + esc(entry.name) + ' from comparison">Remove</button></th>').join('')
    + '</tr></thead><tbody>' + axes.map(([label,value]) => '<tr><th scope="row">' + esc(label) + '</th>'
      + selected.map(entry => '<td>' + value(entry) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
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
    if (focused && focused.matches('[data-compare]')) {
      const prior = focused.textContent;
      focused.textContent = 'Full';
      setTimeout(() => { if (focused.isConnected) focused.textContent = prior; },1200);
    }
    return;
  }
  persist();
  renderDirectory();
  renderCompare();
}

function renderRoute() {
  const route = routes[$('route').value];
  $('route-body').innerHTML = '<p>' + esc(route.note) + '</p><ol>' + route.steps.map(([id,text]) =>
    '<li><strong>' + esc(text) + '</strong><br>' + entryButton(id) + '</li>').join('') + '</ol>';
}

const stackLinks = () => links.filter(({from,to}) => state.stack.includes(from) && state.stack.includes(to));
function renderStack() {
  picker('stack-entry', state.stack);
  $('stack-add').disabled = state.stack.length >= 8;
  $('export').disabled = !state.stack.length;
  const direct = stackLinks();
  const undecorated = state.stack.filter(id => !direct.some(link => link.from === id || link.to === id));
  $('stack-body').innerHTML = state.stack.length ?
    '<ol>' + state.stack.map(id => '<li>' + entryButton(id) + '<button data-stack-remove="' + id
      + '" aria-label="Remove ' + esc(byId.get(id).name) + ' from stack">Remove</button></li>').join('') + '</ol>'
    + '<div class="stack-state"><h3>Documented connections in this stack (' + direct.length + ')</h3>'
    + (direct.length ? '<ul>' + direct.map(link => '<li>' + esc(byId.get(link.from).name) + ' ↔ ' + esc(byId.get(link.to).name)
      + ' · ' + external(link.source,link.label) + '</li>').join('') + '</ul>' : '')
    + (undecorated.length ? '<p>Verify connections for ' + esc(undecorated.map(id => byId.get(id).name).join(', ')) + '. Coverage in this atlas is limited.</p>' : '') + '</div>'
    : '<p class="empty">Add entries or import a workflow route to start.</p>';
}

function addStack(ids) {
  const wanted = [...new Set([...state.stack,...ids.filter(id => byId.has(id))])];
  if (wanted.length > 8) {
    announce('The stack holds eight entries. Remove an entry to make room.');
    return;
  }
  state.stack = wanted;
  persist();
  renderStack();
  announce('Stack updated. ' + wanted.length + ' entries.');
}

function downloadStack() {
  const body = ['# Switchyard stack', '', 'Source review date: ' + checked, '',
    ...state.stack.map(id => {
      const entry = byId.get(id);
      return '- [' + entry.name + '](' + entry.source + ') · ' + entry.role;
    }), '', '## Documented connections', '',
    ...stackLinks().map(link => '- ' + byId.get(link.from).name + ' ↔ ' + byId.get(link.to).name
      + ': [' + link.label + '](' + link.source + ')'),
    '', 'Check compatibility and access separately for your versions and environment.', ''].join('\n');
  const url = URL.createObjectURL(new Blob([body], {type:'text/markdown;charset=utf-8'}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'switchyard-stack.md';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce('Markdown stack downloaded.');
}

function renderLedger() {
  const input = $('evidence-query').value;
  const records = $('evidence-type').value === 'entry'
    ? sorted.map(e => [e.name,e.publisher,e.source,e.id])
    : links.map(e => [byId.get(e.from).name + ' ↔ ' + byId.get(e.to).name,e.label,e.source]);
  const matching = records.filter(record => queryIncludes(input, record.join(' ')));
  $('ledger').innerHTML = matching.length ? '<ul class="ledger">' + matching.map(([name,meta,url,id]) => '<li><strong>'
    + (id ? logo(id) : '') + esc(name) + '</strong><small>' + esc(meta) + '</small>' + external(url,'Primary source') + '</li>').join('') + '</ul>'
    : '<p class="empty">No evidence matches your search.</p>';
}

const dialog = $('detail');
function showDetail(id) {
  const entry = byId.get(id);
  if (!entry) return;
  state.detail = id;
  const adjacent = relations(id);
  const compareAction = state.compare.includes(id) ? 'Remove from comparison' : 'Add to comparison';
  $('detail-body').innerHTML = '<h2 id="detail-title">' + logo(id) + esc(entry.name) + '</h2><p>' + esc(entry.summary) + '</p><dl>'
    + '<dt>Publisher</dt><dd>' + esc(entry.publisher) + '</dd><dt>Surface</dt><dd>' + esc(entry.surface)
    + '</dd><dt>What to check</dt><dd>' + esc(entry.caveat) + '</dd></dl>'
    + '<p class="record-source">' + external(entry.source,'Open primary source') + ' <time datetime="' + checked + '">Reviewed 15 Dec 2026</time></p>'
    + '<div class="detail-actions"><button data-compare="' + id + '">' + compareAction + '</button>'
    + '<button data-stack-add="' + id + '"' + (state.stack.includes(id) ? ' disabled' : '') + '>'
    + (state.stack.includes(id) ? 'In your stack' : 'Add to stack') + '</button></div>'
    + '<h3 class="relation-title">Documented connections (' + adjacent.length + ')</h3>'
    + (adjacent.length ? '<ul>' + adjacent.map(link => '<li>' + entryButton(neighbor(link,id).id)
      + external(link.source,link.label) + '</li>').join('') + '</ul>'
      : '<p>No connections are documented for this entry in the atlas.</p>');
  if (!dialog.open) dialog.showModal();
  else $('close-detail').focus();
  dialog.scrollTop = 0;
}

const regions = ['map','directory','compare','workbench','evidence'];
function filterCategory(category) {
  state.category = category;
  for (const filter of $('filters').children) {
    filter.setAttribute('aria-pressed',String(filter.dataset.category === category));
  }
  renderDirectory();
}

function navigate() {
  const requested = location.hash.slice(1);
  const section = requested === 'models' ? 'directory' : requested;
  const route = regions.includes(section) ? section : 'map';
  if (requested === 'models') {
    $('query').value = '';
    filterCategory('model');
  }
  for (const id of regions) $(id).hidden = route === 'map' ? !['map','directory'].includes(id) : id !== route;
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
}
function openSearch() {
  if (location.hash !== '#directory') location.hash = 'directory';
  navigate();
  $('query').focus();
}
$('filters').innerHTML = Object.entries(categories).map(([id,label]) => '<button data-category="' + id + '" aria-pressed="' + (id === 'all') + '">' + esc(label) + '</button>').join('');
$('route').innerHTML = Object.entries(routes).map(([id,route]) => '<option value="' + id + '">' + esc(route.name) + '</option>').join('');
const modelFamilies = {
  'gpt-mini':'GPT', 'gemini-flash':'Gemini', qwen:'Qwen', deepseek:'DeepSeek', llama:'Llama'
};
$('model-list').innerHTML = entries.filter(entry => entry.category === 'model').map(entry => {
  const name = esc(entry.name);
  const family = esc(modelFamilies[entry.id] || entry.name);
  return '<button class="product-link" data-detail="' + entry.id + '" title="' + name + '">'
    + logo(entry.id) + '<span class="model-name">' + name + '</span>'
    + '<span class="family-name">' + family + '</span></button>';
}).join('');
$('total-count').textContent = entries.length;
$('link-count').textContent = links.length;
$('query').addEventListener('input',renderDirectory);
$('sort').addEventListener('change',renderDirectory);
$('quick-search').addEventListener('click',openSearch);
for (const select of [$('compare-entry'),$('stack-entry')]) {
  select.addEventListener('change', () => updatePickerLogo(select));
}
$('compare-add').addEventListener('click',() => toggleCompare($('compare-entry').value));
$('clear-compare').addEventListener('click',() => {
  state.compare = [];
  persist();
  renderDirectory();
  renderCompare();
  $('compare-entry').focus();
});
$('route').addEventListener('change',renderRoute);
$('apply-route').addEventListener('click',() => addStack(routes[$('route').value].steps.map(([id]) => id)));
$('stack-add').addEventListener('click',() => addStack([$('stack-entry').value]));
$('export').addEventListener('click',downloadStack);
$('evidence-query').addEventListener('input',renderLedger);
$('evidence-type').addEventListener('change',renderLedger);
$('close-detail').addEventListener('click',() => dialog.close());
dialog.addEventListener('close',() => {
  state.detail = null;
  if (returnFocus?.isConnected) returnFocus.focus();
  returnFocus = null;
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
  }
  if (detail) {
    if (!dialog.open) returnFocus = button;
    showDetail(detail);
  }
  if (compare) {
    toggleCompare(compare);
    if (dialog.open) showDetail(state.detail);
    else if (!button.isConnected) {
      ($('entries').querySelector('[data-compare="' + compare + '"]')?.closest('section:not([hidden])')
        ? $('entries').querySelector('[data-compare="' + compare + '"]') : $('compare-entry')).focus();
    }
  }
  if (stackAdd) {
    addStack([stackAdd]);
    showDetail(state.detail);
  }
  if (stackRemove) {
    state.stack = state.stack.filter(id => id !== stackRemove);
    persist();
    renderStack();
    $('stack-entry').focus();
  }
});
mountGraph(byId,id => {
  returnFocus = $('graph-detail');
  showDetail(id);
});
navigate();
renderDirectory();
renderCompare();
renderRoute();
renderStack();
renderLedger();
