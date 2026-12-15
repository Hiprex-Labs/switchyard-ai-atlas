import { links } from './data.js?v=abcae7f7ca32';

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
  const canvas = document.querySelector('#tracks');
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
    button.addEventListener('click', () => {
      active = id;
      draw();
    });
    buttons.set(id,button);
    layer.append(button);
  }

  function draw() {
    const {width,height} = panel.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr,dpr);
    const edges = links.filter(({from,to}) => points.has(from) && points.has(to));
    edges.sort((a,b) => Number(a.from === active || a.to === active) - Number(b.from === active || b.to === active));
    for (const {from,to} of edges) {
      const [x0,y0] = points.get(from);
      const [x1,y1] = points.get(to);
      // Connect the facing edges so short tracks remain visible on narrow screens.
      const direction = Math.sign(x1 - x0);
      const a = [width*x0/100 + direction*buttons.get(from).offsetWidth/2, height*y0/100];
      const b = [width*x1/100 - direction*buttons.get(to).offsetWidth/2, height*y1/100];
      const center = (a[0]+b[0])/2;
      const selected = from === active || to === active;
      ctx.strokeStyle = selected ? '#dff787' : all ? '#9aacf9' : '#596991';
      ctx.lineWidth = selected ? 1.65 : 1;
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.bezierCurveTo(center,a[1],center,b[1],...b);
      ctx.stroke();
    }
    for (const [id,button] of buttons) button.setAttribute('aria-pressed',String(id === active));
    const count = links.filter(({from,to}) => from === active || to === active).length;
    const visible = edges.filter(({from,to}) => from === active || to === active).length;
    status.textContent = entries.get(active).name + ' · ' + visible + ' of ' + count + ' links shown';
  }
  toggle.addEventListener('click', () => {
    all = !all;
    toggle.setAttribute('aria-pressed',String(all));
    draw();
  });
  document.querySelector('#graph-detail').addEventListener('click', () => detail(active));
  const observer = new ResizeObserver(draw);
  observer.observe(panel);
  for (const button of buttons.values()) observer.observe(button);
  draw();
}
