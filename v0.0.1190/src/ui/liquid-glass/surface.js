/**
 * Lightweight DOM helpers, delegated cursor-caustic liquid sheen, morphing segmented tabs,
 * and floating glass toasts for Tervain 0.3 Liquid Glass UI.
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

/** Create a DOM node safely with attributes, event listeners, and children (no innerHTML). */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'className') node.className = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'disabled' || k === 'hidden') node[k] = Boolean(v);
    else node.setAttribute(k, String(v));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
  }
  return node;
}

/**
 * Attach one lightweight delegated pointermove handler that glides the specular caustic highlight
 * across `.lg-sheen` surfaces at 60/120fps using a single requestAnimationFrame slot.
 */
export function attachLiquidSheen(root = document) {
  let pending = null;
  let rafId = 0;

  const flush = () => {
    rafId = 0;
    if (!pending) return;
    const { target, x, y } = pending;
    pending = null;
    const rect = target.getBoundingClientRect();
    target.style.setProperty('--lg-mx', `${Math.round(x - rect.left)}px`);
    target.style.setProperty('--lg-my', `${Math.round(y - rect.top)}px`);
  };

  const onMove = (e) => {
    const surface = e.target?.closest?.('.lg-sheen');
    if (!surface) return;
    pending = { target: surface, x: e.clientX, y: e.clientY };
    if (!rafId) rafId = requestAnimationFrame(flush);
  };

  root.addEventListener('pointermove', onMove, { passive: true });
  return () => {
    root.removeEventListener('pointermove', onMove);
    if (rafId) cancelAnimationFrame(rafId);
  };
}

/**
 * Apple-style morphing glass segmented tab bar with animated spring indicator pill.
 */
export function createSegmentedTabs({ items, activeId, onChange, ariaLabel = 'Categories' }) {
  const wrap = el('div', { className: 'lg-segmented', role: 'tablist', 'aria-label': ariaLabel });
  const thumb = el('span', { className: 'lg-segmented-thumb', 'aria-hidden': 'true' });
  wrap.append(thumb);

  let current = activeId ?? items[0]?.id;
  const buttons = new Map();

  const positionThumb = () => {
    const btn = buttons.get(current);
    if (!btn) return;
    const left = btn.offsetLeft;
    const width = btn.offsetWidth;
    if (width > 0) {
      thumb.style.transform = `translateX(${left}px)`;
      thumb.style.width = `${width}px`;
    }
  };

  for (const item of items) {
    const btn = el(
      'button',
      {
        type: 'button',
        role: 'tab',
        'aria-selected': String(item.id === current),
        onClick: () => setActive(item.id, true),
      },
      item.label,
    );
    buttons.set(item.id, btn);
    wrap.append(btn);
  }

  function setActive(id, notify = false) {
    if (!buttons.has(id)) return;
    current = id;
    for (const [key, btn] of buttons) btn.setAttribute('aria-selected', String(key === current));
    positionThumb();
    if (notify && onChange) onChange(current);
  }

  // Position once laid out in DOM
  requestAnimationFrame(positionThumb);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(positionThumb) : null;
  if (ro) ro.observe(wrap);

  return {
    element: wrap,
    setActive,
    getActive: () => current,
    destroy: () => ro?.disconnect(),
  };
}

/** Floating stack for transient Liquid Glass notifications. */
export function createToastStack(parent = document.body) {
  const stack = el('div', { className: 'lg-toast-stack', role: 'status', 'aria-live': 'polite' });
  parent.append(stack);

  function push(message, { duration = 2600 } = {}) {
    const toast = el('div', { className: 'lg-surface lg-surface--strong lg-toast' }, message);
    stack.append(toast);
    const timer = setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-6px) scale(0.96)';
      setTimeout(() => toast.remove(), 220);
    }, duration);
    return () => {
      clearTimeout(timer);
      toast.remove();
    };
  }

  return { element: stack, push, destroy: () => stack.remove() };
}
