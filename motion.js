// Input can interrupt any transition. Never wait for animation before updating state.
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const running = new WeakMap();
export function cue(element, frames, duration = 220, delay = 0) {
  if (!element || reduced.matches || !element.animate) return;
  running.get(element)?.cancel();
  const animation = element.animate(frames, {
    duration, delay, fill:'backwards', easing:'cubic-bezier(.2,.72,.24,1)'
  });
  running.set(element, animation);
  return animation;
}

export function arrive(element, distance = 6, delay = 0) {
  return cue(element, [
    {opacity:.45, transform:'translateY(' + distance + 'px)'},
    {opacity:1, transform:'none'}
  ], 230, delay);
}

export function acknowledge(element) {
  cue(element, [{backgroundColor:'#dff787'}, {}], 460);
}

// Capture the rendered positions, including any interrupted moves, in one read pass.
export function positions(list) {
  if (reduced.matches || !list.getClientRects().length) return;
  const before = new Map();
  for (const row of list.children) {
    const rect = row.getBoundingClientRect();
    if (rect.top > innerHeight) break;
    if (rect.bottom > 0) before.set(row.querySelector('[data-detail]')?.dataset.detail,rect.top);
  }
  return before;
}
export function settle(list, before) {
  if (!before) return;
  const moves = [];
  for (const row of list.children) {
    const rect = row.getBoundingClientRect();
    if (rect.top > innerHeight) break;
    if (rect.bottom < 0) continue;
    const dy = before.get(row.querySelector('[data-detail]')?.dataset.detail) - rect.top;
    moves.push([row,dy]);
  }
  for (const [row,dy] of moves) {
    if (!Number.isFinite(dy) || Math.abs(dy) > 160) arrive(row);
    else if (Math.abs(dy) > .5) arrive(row,dy);
  }
}

export function mountStrip() {
  const list = document.querySelector('#model-list');
  const track = list.parentElement;
  const viewport = track.parentElement;
  const dialog = document.querySelector('#detail');
  const control = document.querySelector('#motion-control');
  let paused = false;
  try { paused = localStorage.getItem('switchyard-07d-motion') === 'paused'; } catch {}
  function updateControl() {
    control.hidden = reduced.matches;
    control.setAttribute('aria-pressed',String(paused));
    control.setAttribute('aria-label',paused ? 'Play model motion' : 'Pause model motion');
    control.title = control.getAttribute('aria-label');
    control.textContent = paused ? '▶' : 'Ⅱ';
  }
  control.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('switchyard-07d-motion',paused ? 'paused' : 'playing'); } catch {}
    updateControl();
    sync();
  });
  updateControl();
  let visible = false, hovering = false, cycle, width = 0;
  const keyboardFocus = () => list.querySelector('.product-link:focus-visible');
  if (!track.animate) return;
  document.documentElement.classList.add('can-flow');

  function sync() {
    if (!cycle) return;
    if (paused || hovering || keyboardFocus() || !visible || document.hidden || dialog.open) {
      cycle.pause();
    } else cycle.play();
  }
  function reveal() {
    if (!cycle || !keyboardFocus()) return;
    const item = document.activeElement.getBoundingClientRect();
    const frame = viewport.getBoundingClientRect();
    if (item.left < frame.left + 5 || item.right > frame.right - 5) {
      cycle.currentTime = Math.max(0, item.left - list.getBoundingClientRect().left - 10) / speed;
    }
  }
  const speed = .031; // CSS pixels per millisecond
  function measure() {
    const next = list.getBoundingClientRect().width;
    if (reduced.matches) {
      cycle?.cancel();
      cycle = null;
      width = 0;
      while (track.lastElementChild !== list) track.lastElementChild.remove();
      return;
    }
    if (!next) return;
    const copies = Math.ceil(viewport.clientWidth / next);
    if (width === next && track.childElementCount === copies + 1) {
      reveal();
      return;
    }
    const phase = width ? (cycle.currentTime * speed / width) % 1 : 0;
    cycle?.cancel();
    width = next;
    while (track.lastElementChild !== list) track.lastElementChild.remove();
    for (let i=0; i<copies; i++) {
      const copy = list.cloneNode(true);
      copy.removeAttribute('id');
      copy.setAttribute('aria-hidden','true');
      for (const button of copy.children) button.tabIndex = -1;
      track.append(copy);
    }
    cycle = track.animate([{transform:'translateX(0)'},{transform:'translateX(-' + width + 'px)'}],
      {duration:width / speed, iterations:Infinity, easing:'linear'});
    cycle.currentTime = phase * width / speed;
    sync();
    reveal();
  }
  // Delegate to the visible logo and label, including those in repeated groups.
  function setHover(event, target) {
    if (event.pointerType !== 'mouse') return;
    const overLink = !!target?.matches?.('.model-group .product-link > :is(img,span)');
    if (hovering === overLink) return;
    hovering = overLink;
    sync();
  }
  viewport.addEventListener('pointerover', event => setHover(event, event.target));
  viewport.addEventListener('pointerout', event => setHover(event, event.relatedTarget));
  viewport.addEventListener('focusin', () => { sync(); reveal(); });
  viewport.addEventListener('focusout', () => queueMicrotask(sync));
  // Replicas forward the same detail action, but never participate in keyboard order.
  viewport.addEventListener('mousedown', e => { if (e.target.closest('[aria-hidden]')) e.preventDefault(); });
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(viewport);
  const resize = new ResizeObserver(measure);
  resize.observe(list);
  resize.observe(viewport);
  reduced.addEventListener('change',() => { updateControl(); measure(); });
  sync();
  measure();
}
reduced.addEventListener('change', () => {
  if (reduced.matches) for (const animation of document.getAnimations()) {
    if (animation.effect.getTiming().iterations !== Infinity) animation.cancel();
  }
});
