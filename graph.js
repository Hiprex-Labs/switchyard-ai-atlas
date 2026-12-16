import { cue, arrive, reduced } from './motion.js?v=dc1590c895d4';
import { links } from './data.js?v=739adbcc43b0';

// Keep labels in document order so both the keyboard and the eye can follow the columns.
const nodes = [
  ['codex','Codex',16,17], ['claude-code','Claude Code',16,39],
  ['gemini-cli','Gemini CLI',16,61], ['vscode','VS Code',16,83],
  ['skill-format','Agent Skills',50,21], ['mcp','MCP',50,58],
  ['context7','Context7',84,15], ['github-mcp','GitHub MCP',84,38],
  ['playwright-mcp','Playwright MCP',84,61], ['filesystem','Filesystem',84,84]
];

export function mountGraph(entries, detail) {
  const panel = document.querySelector('#graph');
  const layer = document.querySelector('#nodes');
  const tracks = document.querySelector('#tracks');
  const toggle = document.querySelector('#graph-toggle');
  const status = document.querySelector('#graph-status');
  const points = new Map(nodes.map(node => [node[0],node.slice(2,4)]));
  const buttons = new Map();
  let active = 'mcp';
  let all = false;

  for (const [id,label,x,y] of nodes) {
    const button = document.createElement('button');
    button.className = 'node';
    button.dataset.id = id;
    button.style.left = x + '%';
    button.style.top = y + '%';
    const name = entries.get(id).name;
    if (name !== label) button.setAttribute('aria-label', label + ' — ' + name);
    const icon = document.createElement('img');
    icon.src = 'brands/' + entries.get(id).logo;
    icon.alt = '';
    icon.width = 23;
    icon.height = 23;
    const caption = document.createElement('span');
    caption.textContent = label;
    button.append(icon, caption);
    button.addEventListener('click', () => select(id));
    button.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') preview(id); });
    button.addEventListener('pointerleave', () => preview());
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) preview(id); });
    button.addEventListener('blur', () => preview());
    buttons.set(id,button);
    layer.append(button);
  }

  const edges = links.filter(({from,to,kind}) => points.has(from) && points.has(to) && (!kind || kind === 'documented' || kind === 'tested')).map(({from,to,label}) => {
    const rail = document.createElementNS(tracks.namespaceURI,'path');
    const pulse = rail.cloneNode();
    const title = document.createElementNS(tracks.namespaceURI,'title');
    title.textContent = entries.get(from).name + ' · ' + label + ' · ' + entries.get(to).name;
    rail.append(title);
    pulse.classList.add('pulse');
    pulse.setAttribute('pathLength','1');
    tracks.append(rail);
    return {from,to,rail,pulse,touches:id => from === id || to === id};
  });
  tracks.append(...edges.map(e => e.pulse));

  function layout() {
    const {width,height} = panel.getBoundingClientRect();
    if (!width || !height) return;
    const halves = new Map([...buttons].map(([id,b]) => [id,b.offsetWidth / 2]));
    for (const {from,to,rail,pulse} of edges) {
      const [x0,y0] = points.get(from);
      const [x1,y1] = points.get(to);
      const direction = Math.sign(x1 - x0);
      const a = width*x0/100 + direction*halves.get(from);
      const b = width*x1/100 - direction*halves.get(to);
      const y = height*y0/100, end = height*y1/100;
      const center = (a+b)/2;
      const path = ['M',a,y,'C',center,y,center,end,b,end].join(' ');
      rail.setAttribute('d',path);
      pulse.setAttribute('d',path);
    }
  }

  function trace(id) {
    if (reduced.matches) return;
    let n = 0;
    for (const edge of edges) {
      edge.animation?.cancel();
      if (!edge.touches(id)) continue;
      const forward = edge.from === id;
      edge.animation = cue(edge.pulse, [
        {strokeDashoffset:forward ? '0' : '-.94',opacity:0},
        {opacity:1,offset:.12},
        {opacity:1,offset:.85},
        {strokeDashoffset:forward ? '-.94' : '0',opacity:0}
      ], 760, n++ * 24);
      if (edge.animation) edge.animation.effect.updateTiming({easing:'cubic-bezier(.36,.1,.38,.98)'});
    }
  }
  function preview(id) {
    for (const edge of edges) edge.rail.classList.toggle('preview',edge.touches(id));
    if (id) trace(id);
  }
  function select(id, animate = true) {
    active = id;
    for (const edge of edges) edge.rail.classList.toggle('selected',edge.touches(id));
    for (const [key,button] of buttons) {
      button.setAttribute('aria-pressed',String(key === id));
      button.classList.toggle('adjacent',key !== id && edges.some(e => e.touches(id) && e.touches(key)));
    }
    const count = links.filter(({from,to}) => from === id || to === id).length;
    const visible = edges.filter(e => e.touches(id)).length;
    status.textContent = entries.get(id).name + ' · ' + visible + ' map links · ' + count + ' catalog relationships';
    if (animate) {
      trace(id);
      arrive(status,3);
    }
  }
  toggle.addEventListener('click', () => {
    all = !all;
    toggle.setAttribute('aria-pressed',String(all));
    tracks.classList.toggle('all',all);
    trace(active);
  });
  const inspect = document.querySelector('#graph-detail');
  inspect.addEventListener('pointerenter', () => trace(active));
  inspect.addEventListener('focus', () => trace(active));
  inspect.addEventListener('click', () => detail(active));
  const observer = new ResizeObserver(layout);
  observer.observe(panel);
  for (const button of buttons.values()) observer.observe(button);
  const example = document.querySelector('#graph-example');
  example?.addEventListener('click', () => select('playwright-mcp'));
  select(active,false);
  layout();
}
