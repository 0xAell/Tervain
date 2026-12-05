// Small helpers the glass parts share: building elements, motion that respects the player's settings, FLIP moves,
// the pointer sheen, and a frame-time watch that drops to lite glass on a slow device. Nothing here touches the
// document until it is called, so the pure parts load in Node for tests.

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Builds an element. `props` takes `class`, `text`, `style` (custom properties included), `on` (event handlers) and
 * any attribute; `hidden`, `disabled` and similar take booleans. Text is always set as text, never parsed as HTML.
 */
export function h(tag, props = {}, ...children) {
  const el = tag.startsWith('svg:') ? document.createElementNS(SVG, tag.slice(4)) : document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.setAttribute('class', value);
    else if (key === 'text') el.textContent = value;
    else if (key === 'style') for (const [k, v] of Object.entries(value)) el.style.setProperty(k, v);
    else if (key === 'on') for (const [type, fn] of Object.entries(value)) el.addEventListener(type, fn);
    else el.setAttribute(key, value === true ? '' : value);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children) {
    if (child == null || child === false) continue;
    if (Array.isArray(child)) append(el, child);
    else el.append(child instanceof Node ? child : String(child));
  }
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

let serial = 0;
export const uid = (prefix = 'g') => `${prefix}-${++serial}`;

/** Text only a screen reader hears. */
export const srOnly = (text) => h('span', { class: 'g-sr', text });

/** True when the player or the system asks for less movement. data-motion="full" on the root overrides the system. */
export function reducedMotion() {
  const set = document.documentElement.dataset.motion;
  if (set) return set === 'reduced';
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * A damped spring sampled into a CSS linear() easing, with the time it takes to settle. Under-damped springs
 * overshoot a little; critically damped ones do not.
 */
export function spring({ stiffness = 240, damping = 22, mass = 1, points = 20, settle = 0.004 } = {}) {
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const at = (t) => {
    if (zeta < 1) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
    }
    return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  };
  const step = 1 / 240;
  let end = step;
  for (let t = 0; t < 5; t += step) if (Math.abs(1 - at(t)) > settle) end = t + step;
  const samples = [];
  for (let i = 0; i <= points; i++) samples.push(i === points ? 1 : Math.round(at((end * i) / points) * 1000) / 1000);
  return { easing: `linear(${samples.join(', ')})`, duration: Math.round(end * 1000) };
}

export const SPRING = spring();
export const SNAP = spring({ stiffness: 420, damping: 34 });
export const BOUNCE = spring({ stiffness: 320, damping: 16 });

const supportsLinear = () => globalThis.CSS?.supports?.('transition-timing-function', 'linear(0, 1)') ?? false;

/**
 * Element.animate with the kit's settings: a spring by default, and under reduced motion only the opacity of the
 * keyframes is kept, over a short fade. Resolves when done (or at once when the element is not animatable).
 */
export function animate(el, keyframes, { spring: curve = SPRING, ...options } = {}) {
  if (!el?.animate) return Promise.resolve();
  let frames = keyframes;
  let timing = { duration: curve.duration, easing: supportsLinear() ? curve.easing : 'cubic-bezier(.2,.8,.2,1)', ...options };
  if (reducedMotion()) {
    frames = keyframes.map((k) => ('opacity' in k ? { opacity: k.opacity } : {}));
    timing = { ...timing, duration: Math.min(timing.duration, 180), easing: 'ease-out' };
  }
  const run = el.animate(frames, timing);
  return run.finished.catch(() => {});
}

/**
 * FLIP: measures `elements`, runs `change` (which may reorder, add or remove them), then plays each survivor from
 * where it was to where it now is. Only transforms move.
 */
export function flip(elements, change, curve = SPRING) {
  const before = new Map([...elements].map((el) => [el, el.getBoundingClientRect()]));
  change();
  if (reducedMotion()) return;
  for (const [el, was] of before) {
    if (!el.isConnected) continue;
    const now = el.getBoundingClientRect();
    const dx = was.left - now.left;
    const dy = was.top - now.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
      duration: curve.duration,
      easing: supportsLinear() ? curve.easing : 'cubic-bezier(.2,.8,.2,1)',
      composite: 'add',
    });
  }
}

/**
 * Removes an element after its leave animation (class g-leaving); at once under reduced motion. `wrap` receives the
 * removal, so a caller can FLIP the siblings around it: leave(el, (remove) => flip(rest, remove)).
 */
export function leave(el, wrap = (remove) => remove()) {
  if (!el?.isConnected) return Promise.resolve();
  el.classList.add('g-leaving');
  const remove = () => el.remove();
  const names = getComputedStyle(el).animationName;
  if (!names || names === 'none') {
    wrap(remove);
    return Promise.resolve();
  }
  return new Promise((done) => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      wrap(remove);
      done();
    };
    el.addEventListener('animationend', (e) => e.target === el && finish());
    setTimeout(finish, 420);
  });
}

/**
 * The pointer sheen on every .g-sheen surface under `root`. One passive listener and at most one style write per
 * frame, to the surface under the pointer only. Returns a function that stops it.
 */
export function enableSheen(root = document) {
  let frame = 0;
  let last = null;
  const move = (e) => {
    last = e;
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const paint = () => {
    frame = 0;
    const target = last?.target?.closest?.('.g-sheen');
    if (!target) return;
    const box = target.getBoundingClientRect();
    target.style.setProperty('--px', `${(last.clientX - box.left).toFixed(0)}px`);
    target.style.setProperty('--py', `${(last.clientY - box.top).toFixed(0)}px`);
  };
  root.addEventListener('pointermove', move, { passive: true });
  return () => {
    root.removeEventListener('pointermove', move);
    cancelAnimationFrame(frame);
  };
}

/**
 * Turns the rim light of every glass surface toward the pointer, as if the light came from where the player looks.
 * Writes one property on the root, only when the angle moves by more than two degrees.
 */
export function enableLightFollow(target = document.documentElement) {
  let frame = 0;
  let angle = 160;
  let x = 0;
  let y = 0;
  const move = (e) => {
    x = e.clientX;
    y = e.clientY;
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const paint = () => {
    frame = 0;
    const a = (Math.atan2(y - innerHeight / 2, x - innerWidth / 2) * 180) / Math.PI + 270;
    const next = Math.round(((a % 360) + 360) % 360);
    if (Math.abs(next - angle) < 2) return;
    angle = next;
    target.style.setProperty('--g-light', `${angle}deg`);
  };
  addEventListener('pointermove', move, { passive: true });
  return () => {
    removeEventListener('pointermove', move);
    cancelAnimationFrame(frame);
    target.style.removeProperty('--g-light');
  };
}

/** The median of the frame times in `samples` (milliseconds). */
export function median(samples) {
  if (!samples.length) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Watches frame times for `frames` frames. When the median frame is slower than `budget` ms, sets data-glass="lite"
 * on the root (unless the player already chose) and calls `onSlow`. Returns a function that stops the watch.
 */
export function watchFrames({ budget = 22, frames = 90, onSlow } = {}) {
  const times = [];
  let prev = 0;
  let id = requestAnimationFrame(function tick(now) {
    if (prev) times.push(now - prev);
    prev = now;
    if (times.length < frames) {
      id = requestAnimationFrame(tick);
      return;
    }
    const slow = median(times) > budget;
    if (slow && !document.documentElement.dataset.glass) document.documentElement.dataset.glass = 'lite';
    if (slow) onSlow?.(median(times));
  });
  return () => cancelAnimationFrame(id);
}

/** A live region for announcements, created once per document. */
export function announce(text, politeness = 'polite') {
  let region = document.getElementById(`g-live-${politeness}`);
  if (!region) {
    region = h('div', { id: `g-live-${politeness}`, class: 'g-sr', 'aria-live': politeness, 'aria-atomic': 'true' });
    document.body.append(region);
  }
  region.textContent = '';
  requestAnimationFrame(() => (region.textContent = text));
}
