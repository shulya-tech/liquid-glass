/**
 * Stage Compositor & Island Cluster Manager
 * Hardware-accelerated Screen-Space WebGL with per-z-index layering.
 * Restricts DOM capture and GPU rendering strictly to active cluster regions.
 */

const { DEFAULT_FUSION_DISTANCE } = require('./options.cjs');
const { getDevicePixelRatio,
  hasLiveBackgroundCanvas,
  getRectDistance,
  isMobileDevice,
  isIOSDevice } = require('./dom.cjs');
const { renderDomSurfacesToCache, renderGlassSubtreesToCanvas } = require('./dom-cache.cjs');
const { renderIsolatedController } = require('../canvas2d/isolated.cjs');
const { WebGLGlassRenderer } = require('../webgl/renderer.cjs');

const controllerRegistry = exports.controllerRegistry = new Set();

let stageCanvas = null;
let stageCtx = null;
let domCacheCanvas = null;
let domCacheCtx = null;
let domBelowCanvas = null;
let domBelowCtx = null;
let layeredStageCanvas = null;
let layeredStageCtx = null;
const DEFAULT_DOM_PAD_Y = 200;
let activeDomPadY = DEFAULT_DOM_PAD_Y;
let domCacheDirty = true;
let domCacheHasContent = false;
let domBelowHasContent = false;
let domCacheScrollY = 0;
let lastScrollEventTime = 0;

// Per-z-index WebGL canvas layers: Map<number, { canvas: HTMLCanvasElement, renderer: WebGLGlassRenderer }>
const zLayers = new Map();
let activeFusedPairs = new Set();
let activeClusterBoxes = [];
let rafScheduled = false;
let rafId = 0;
let listenersAttached = false;
let stageDirty = true;

// Animation repaint window for hover / blur / CSS transitions / animations near glass clusters
let activeTransitionCount = 0;
let animationWindowUntil = 0;

let cachedBodyBg = '';
let cachedBodyBgClean = '';
let cachedDirectBgCanvas = null;
let cachedDirectBgCheckedAt = 0;

function getBodyBg() {
  if (cachedBodyBg) return cachedBodyBgClean;
  if (typeof document === 'undefined') return 'transparent';
  const bodyBg = window.getComputedStyle(document.body).backgroundColor;
  const isTransparent = (c) => !c || c === 'transparent' || c === 'rgba(0, 0, 0, 0)';
  if (!isTransparent(bodyBg)) {
    cachedBodyBg = bodyBg;
    cachedBodyBgClean = bodyBg;
    return cachedBodyBgClean;
  }
  const htmlBg = window.getComputedStyle(document.documentElement).backgroundColor;
  cachedBodyBg = isTransparent(htmlBg) ? 'transparent' : htmlBg;
  cachedBodyBgClean = cachedBodyBg;
  return cachedBodyBgClean;
}

function ensureStageBuffers(customDpr = 0, frosted = 0, domPadY = activeDomPadY) {
  if (typeof document === 'undefined') return false;
  const dpr = getDevicePixelRatio(customDpr, frosted);
  const docEl = document.documentElement;
  const vw = window.innerWidth || (docEl ? docEl.clientWidth : 1024);
  const vh = window.innerHeight || (docEl ? docEl.clientHeight : 768);
  const bufW = Math.max(1, Math.round(vw * dpr));
  const bufH = Math.max(1, Math.round(vh * dpr));
  const cacheH = Math.max(1, Math.round((vh + domPadY * 2) * dpr));

  if (!stageCanvas) {
    stageCanvas = document.createElement('canvas');
    stageCtx = stageCanvas.getContext('2d', { alpha: true });
    domCacheCanvas = document.createElement('canvas');
    domCacheCtx = domCacheCanvas.getContext('2d', { alpha: true });
    domBelowCanvas = document.createElement('canvas');
    domBelowCtx = domBelowCanvas.getContext('2d', { alpha: true });
  }

  if (stageCanvas.width !== bufW || stageCanvas.height !== bufH) {
    stageCanvas.width = bufW;
    stageCanvas.height = bufH;
    stageDirty = true;
  }
  if (domCacheCanvas && (domCacheCanvas.width !== bufW || domCacheCanvas.height !== cacheH)) {
    domCacheCanvas.width = bufW;
    domCacheCanvas.height = cacheH;
    domCacheDirty = true;
  }
  if (domBelowCanvas && (domBelowCanvas.width !== bufW || domBelowCanvas.height !== cacheH)) {
    domBelowCanvas.width = bufW;
    domBelowCanvas.height = cacheH;
    domCacheDirty = true;
  }

  return true;
}

exports.setUseWebGL = function setUseWebGL() {
  scheduleStageRedraw();
}

let offscreenParentLayer = null;
const parentProxies = new Map();
const selfProxies = new Map();
const activeScrollContainers = new Map();

exports.cleanupControllerProxies = function cleanupControllerProxies(ctrl) {
  if (!ctrl) return;
  const p = parentProxies.get(ctrl);
  if (p) {
    if (p.canvas && p.canvas.parentNode) p.canvas.parentNode.removeChild(p.canvas);
    parentProxies.delete(ctrl);
  }
  const s = selfProxies.get(ctrl);
  if (s) {
    if (s.canvas && s.canvas.parentNode) s.canvas.parentNode.removeChild(s.canvas);
    selfProxies.delete(ctrl);
  }
}

function blitClusterToProxy(proxy, c, sourceCanvas, bufW, bufH, dpr, renderedLowerItems, zIndex = 0) {
  if (!proxy || !proxy.ctx) return;
  const pw = proxy.canvas.width;
  const ph = proxy.canvas.height;
  const sx = Math.max(0, Math.round(c._boxLeft * dpr));
  const sy = Math.max(0, Math.round(c._boxTop * dpr));
  const dx = sx - Math.round(c._boxLeft * dpr);
  const dy = sy - Math.round(c._boxTop * dpr);
  const sw = Math.min(bufW - sx, pw - dx);
  const sh = Math.min(bufH - sy, ph - dy);

  proxy.ctx.clearRect(0, 0, pw, ph);
  if (sw > 0 && sh > 0) {
    proxy.ctx.drawImage(sourceCanvas, sx, sy, sw, sh, dx, dy, sw, sh);
  }

  renderedLowerItems.push({
    canvas: proxy.canvas,
    isProxy: true,
    boxLeft: c._boxLeft,
    boxTop: c._boxTop,
    boxRight: c._boxRight,
    boxBottom: c._boxBottom,
    elemLeft: c._elemRect ? c._elemRect.left : c._boxLeft,
    elemTop: c._elemRect ? c._elemRect.top : c._boxTop,
    elemRight: c._elemRect ? c._elemRect.right : c._boxRight,
    elemBottom: c._elemRect ? c._elemRect.bottom : c._boxBottom,
    zIndex,
    ctrls: c._ctrls
  });
}

function trimHoleAgainstNeighbor(hole, nL, nT, nR, nB) {
  if (nR <= hole.l || nL >= hole.r || nB <= hole.t || nT >= hole.b) return true;
  let bestArea = 0;
  let bestEdge = 0;
  let bestVal = 0;
  const h = hole.b - hole.t;
  const w = hole.r - hole.l;
  if (nL > hole.l) {
    const a = (nL - hole.l) * h;
    if (a > bestArea) { bestArea = a; bestEdge = 1; bestVal = nL; }
  }
  if (nR < hole.r) {
    const a = (hole.r - nR) * h;
    if (a > bestArea) { bestArea = a; bestEdge = 2; bestVal = nR; }
  }
  if (nT > hole.t) {
    const a = w * (nT - hole.t);
    if (a > bestArea) { bestArea = a; bestEdge = 3; bestVal = nT; }
  }
  if (nB < hole.b) {
    const a = w * (hole.b - nB);
    if (a > bestArea) { bestArea = a; bestEdge = 4; bestVal = nB; }
  }
  if (bestEdge === 0) return false;
  if (bestEdge === 1) hole.r = bestVal;
  else if (bestEdge === 2) hole.l = bestVal;
  else if (bestEdge === 3) hole.b = bestVal;
  else if (bestEdge === 4) hole.t = bestVal;
  return hole.r - hole.l > 4 && hole.b - hole.t > 4;
}

function subtractHolesFromBox(bL, bT, bR, bB, holes) {
  let rects = [{ l: bL, t: bT, r: bR, b: bB }];
  for (let hi = 0; hi < holes.length; hi++) {
    const h = holes[hi];
    const next = [];
    for (let ri = 0; ri < rects.length; ri++) {
      const r = rects[ri];
      if (h.r <= r.l || h.l >= r.r || h.b <= r.t || h.t >= r.b) {
        next.push(r);
        continue;
      }
      const cL = Math.max(r.l, h.l);
      const cR = Math.min(r.r, h.r);
      const cT = Math.max(r.t, h.t);
      const cB = Math.min(r.b, h.b);
      if (cT > r.t) next.push({ l: r.l, t: r.t, r: r.r, b: cT });
      if (r.b > cB) next.push({ l: r.l, t: cB, r: r.r, b: r.b });
      if (cL > r.l) next.push({ l: r.l, t: cT, r: cL, b: cB });
      if (r.r > cR) next.push({ l: cR, t: cT, r: r.r, b: cB });
    }
    rects = next;
    if (rects.length === 0) break;
  }
  return rects;
}

function ensureSelfProxy(ctrl, elemRect, boxLeft, boxTop, boxRight, boxBottom, dpr) {
  const el = ctrl && ctrl.element;
  if (!el) return null;
  let proxy = selfProxies.get(ctrl);
  if (!proxy || proxy.el !== el) {
    if (proxy && proxy.canvas.parentNode) {
      proxy.canvas.parentNode.removeChild(proxy.canvas);
    }
    const canvas = document.createElement('canvas');
    canvas.className = 'lg-webgl-canvas lg-self-proxy-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `
      position: absolute;
      left: 0;
      top: 0;
      pointer-events: none;
      display: block;
      visibility: visible;
      z-index: -1;
    `;
    el.insertBefore(canvas, el.firstChild);
    const ctx = canvas.getContext('2d', { alpha: true });
    proxy = { canvas, ctx, el };
    selfProxies.set(ctrl, proxy);
  } else if (el.firstChild && proxy.canvas !== el.firstChild) {
    el.insertBefore(proxy.canvas, el.firstChild);
  }

  const scaleX = el.offsetWidth > 0 ? elemRect.width / el.offsetWidth : 1;
  const scaleY = el.offsetHeight > 0 ? elemRect.height / el.offsetHeight : 1;
  const localLeft = (boxLeft - elemRect.left) / scaleX - el.clientLeft;
  const localTop = (boxTop - elemRect.top) / scaleY - el.clientTop;
  const cssW = Math.max(1, (boxRight - boxLeft) / scaleX);
  const cssH = Math.max(1, (boxBottom - boxTop) / scaleY);
  const pw = Math.max(1, Math.round(cssW * dpr));
  const ph = Math.max(1, Math.round(cssH * dpr));
  if (proxy.canvas.width !== pw || proxy.canvas.height !== ph) {
    proxy.canvas.width = pw;
    proxy.canvas.height = ph;
  }
  const sLeft = `${localLeft}px`;
  const sTop = `${localTop}px`;
  const sW = `${cssW}px`;
  const sH = `${cssH}px`;
  if (proxy._sLeft !== sLeft) { proxy.canvas.style.left = sLeft; proxy._sLeft = sLeft; }
  if (proxy._sTop !== sTop) { proxy.canvas.style.top = sTop; proxy._sTop = sTop; }
  if (proxy._sW !== sW) { proxy.canvas.style.width = sW; proxy._sW = sW; }
  if (proxy._sH !== sH) { proxy.canvas.style.height = sH; proxy._sH = sH; }
  if (proxy.canvas.style.visibility !== 'visible') {
    proxy.canvas.style.visibility = 'visible';
  }
  return proxy;
}

function ensureOffscreenParentLayer(bufW, bufH) {
  if (typeof document === 'undefined') return null;
  if (!offscreenParentLayer) {
    const canvas = document.createElement('canvas');
    canvas.width = bufW;
    canvas.height = bufH;
    let renderer = null;
    try {
      renderer = new WebGLGlassRenderer(canvas, { preserveDrawingBuffer: true, desynchronized: false });
    } catch {
      return null;
    }
    offscreenParentLayer = { canvas, renderer };
  }
  if (offscreenParentLayer.canvas.width !== bufW || offscreenParentLayer.canvas.height !== bufH) {
    offscreenParentLayer.canvas.width = bufW;
    offscreenParentLayer.canvas.height = bufH;
  }
  return offscreenParentLayer;
}

function ensureParentProxy(clusterCtrls, boxLeft, boxTop, boxRight, boxBottom, dpr) {
  const firstCtrl = clusterCtrls[0];
  const firstEl = firstCtrl && firstCtrl.element;
  const parent = firstEl && firstEl.parentElement;
  if (!parent) return null;

  // Find the earliest DOM sibling in `parent` among this cluster's elements
  // so proxy.canvas is always inserted BEFORE every glass element in the cluster.
  let earliestEl = firstEl;
  for (let i = 1; i < clusterCtrls.length; i++) {
    const candidate = clusterCtrls[i] && clusterCtrls[i].element;
    if (
      candidate &&
      candidate.parentElement === parent &&
      (earliestEl.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_PRECEDING) !== 0
    ) {
      earliestEl = candidate;
    }
  }

  let proxy = parentProxies.get(firstCtrl);
  if (!proxy || proxy.parent !== parent) {
    if (proxy && proxy.canvas.parentNode) {
      proxy.canvas.parentNode.removeChild(proxy.canvas);
    }
    const parentSt = window.getComputedStyle(parent);
    if (parentSt.position === 'static') {
      parent.style.position = 'relative';
    }
    const canvas = document.createElement('canvas');
    canvas.className = 'lg-webgl-canvas lg-parent-proxy-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const elZ = window.getComputedStyle(earliestEl).zIndex;
    const zRule = elZ && elZ !== 'auto' ? elZ : '0';
    canvas.style.cssText = `
      position: absolute;
      left: 0;
      top: 0;
      pointer-events: none;
      display: block;
      visibility: visible;
      z-index: ${zRule};
    `;
    const anchorTarget = parent.firstChild || earliestEl;
    parent.insertBefore(canvas, anchorTarget);
    const ctx = canvas.getContext('2d', { alpha: true });
    proxy = { canvas, ctx, parent };
    parentProxies.set(firstCtrl, proxy);
  } else if (
    parent.firstChild &&
    proxy.canvas !== parent.firstChild &&
    (earliestEl.compareDocumentPosition(proxy.canvas) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  ) {
    parent.insertBefore(proxy.canvas, parent.firstChild);
  }

  const pr = parent.getBoundingClientRect();
  const localLeft = boxLeft - pr.left - parent.clientLeft + parent.scrollLeft;
  const localTop = boxTop - pr.top - parent.clientTop + parent.scrollTop;
  const cssW = Math.max(1, boxRight - boxLeft);
  const cssH = Math.max(1, boxBottom - boxTop);
  const pw = Math.max(1, Math.round(cssW * dpr));
  const ph = Math.max(1, Math.round(cssH * dpr));

  const { canvas } = proxy;
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const sLeft = `${localLeft}px`;
  const sTop = `${localTop}px`;
  const sW = `${cssW}px`;
  const sH = `${cssH}px`;
  if (proxy._sLeft !== sLeft) { canvas.style.left = sLeft; proxy._sLeft = sLeft; }
  if (proxy._sTop !== sTop) { canvas.style.top = sTop; proxy._sTop = sTop; }
  if (proxy._sW !== sW) { canvas.style.width = sW; proxy._sW = sW; }
  if (proxy._sH !== sH) { canvas.style.height = sH; proxy._sH = sH; }
  if (canvas.style.visibility !== 'visible') {
    canvas.style.visibility = 'visible';
  }
  return proxy;
}

let viewportObserver = null;

function ensureViewportObserver() {
  if (viewportObserver || typeof IntersectionObserver === 'undefined') return viewportObserver;
  viewportObserver = new IntersectionObserver(
    (entries) => {
      let becameVisible = false;
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const ctrl = entry.target && entry.target._lgController;
        if (!ctrl) continue;
        const wasVisible = ctrl._inViewport !== false;
        ctrl._inViewport = entry.isIntersecting;
        if (entry.isIntersecting && !wasVisible) {
          ctrl.invalidateRect();
          becameVisible = true;
        }
      }
      if (becameVisible) {
        domCacheDirty = true;
        stageDirty = true;
        scheduleStageRedraw(true);
      }
    },
    { rootMargin: '450px' }
  );
  return viewportObserver;
}

exports.observeControllerVisibility = function observeControllerVisibility(ctrl) {
  if (!ctrl || !ctrl.element) return;
  const obs = ensureViewportObserver();
  if (obs) {
    obs.observe(ctrl.element);
  } else {
    ctrl._inViewport = true;
  }
}

exports.unobserveControllerVisibility = function unobserveControllerVisibility(ctrl) {
  if (!ctrl || !ctrl.element || !viewportObserver) return;
  viewportObserver.unobserve(ctrl.element);
}

exports.isWebGLActive = function isWebGLActive() {
  for (const layer of zLayers.values()) {
    if (layer.renderer) return true;
  }
  return Boolean(offscreenParentLayer && offscreenParentLayer.renderer);
}

function ensureZLayer(zIndex, bufW, bufH) {
  if (typeof document === 'undefined') return null;

  const docEl = document.documentElement;
  const vw = window.innerWidth || (docEl ? docEl.clientWidth : 1024);
  const vh = window.innerHeight || (docEl ? docEl.clientHeight : 768);
  const sysDpr = window.devicePixelRatio || 1;
  const w = bufW || Math.max(1, Math.round(vw * sysDpr));
  const h = bufH || Math.max(1, Math.round(vh * sysDpr));

  let layer = zLayers.get(zIndex);
  if (!layer) {
    const canvas = document.createElement('canvas');
    canvas.className = 'lg-cluster-webgl-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `
      position: fixed;
      left: 0;
      top: 0;
      width: ${vw}px;
      height: ${vh}px;
      pointer-events: none;
      display: block;
      visibility: hidden;
      z-index: ${zIndex};
    `;
    canvas.width = w;
    canvas.height = h;
    // Insert at the start of body so at the same z-index, the glass element's
    // own DOM children (logo, links, buttons) always paint crisply on top of the WebGL glass.
    if (document.body.firstChild) {
      document.body.insertBefore(canvas, document.body.firstChild);
    } else {
      document.body.appendChild(canvas);
    }

    let renderer = null;
    try {
      renderer = new WebGLGlassRenderer(canvas);
    } catch (err) {
      console.warn('[LiquidGlass] WebGL initialization failed:', err);
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return null;
    }

    layer = { canvas, renderer };
    zLayers.set(zIndex, layer);
  }

  const { canvas } = layer;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const cssW = `${vw}px`;
  const cssH = `${vh}px`;
  if (canvas.style.width !== cssW) canvas.style.width = cssW;
  if (canvas.style.height !== cssH) canvas.style.height = cssH;

  return layer;
}

let cachedUserBgCanvas = null;

function isFullViewportCanvas(c, vw, vh) {
  if (!c || !c.isConnected || c.width <= 0 || c.height <= 0) return false;
  const cr = c.getBoundingClientRect();
  return (
    Math.abs(cr.left) < 1 &&
    Math.abs(cr.top) < 1 &&
    Math.abs(cr.width - vw) < 2 &&
    Math.abs(cr.height - vh) < 2
  );
}

function captureViewportStage(
  customDpr = 0,
  scanMinY = -40,
  scanMaxY = 0,
  clusterBoxes = null,
  frosted = 0,
  domPadY = activeDomPadY
) {
  if (!ensureStageBuffers(customDpr, frosted, domPadY)) return;
  const dpr = getDevicePixelRatio(customDpr, frosted);
  const bw = stageCanvas.width;
  const bh = stageCanvas.height;
  const vw = Math.round(bw / dpr);
  const vh = Math.round(bh / dpr);
  const effMaxY = scanMaxY > 0 ? scanMaxY : vh + 40;

  if (!cachedUserBgCanvas || !cachedUserBgCanvas.isConnected) {
    cachedUserBgCanvas = null;
    const allCanvases = document.querySelectorAll('canvas');
    for (let i = 0; i < allCanvases.length; i++) {
      const c = allCanvases[i];
      if (
        c === stageCanvas ||
        c === domCacheCanvas ||
        c === domBelowCanvas ||
        (c.className && String(c.className).includes('lg-')) ||
        c.getAttribute('data-lg-ignore') === 'true'
      ) {
        continue;
      }
      if (c.width > 0 && c.height > 0) {
        cachedUserBgCanvas = c;
        break;
      }
    }
  }

  const curScrollY = typeof window !== 'undefined' ? (window.scrollY || window.pageYOffset || 0) : 0;
  if (!domCacheDirty && domCacheCanvas && Math.abs(curScrollY - domCacheScrollY) > Math.max(0, domPadY - 40)) {
    domCacheDirty = true;
  }

  if (domCacheDirty || !domCacheCanvas) {
    const ch = domCacheCanvas ? domCacheCanvas.height : bh;
    const paddedClusterBoxes =
      clusterBoxes && clusterBoxes.length > 0
        ? clusterBoxes.map((b) => {
            const p = typeof b.pad === 'number' ? b.pad : domPadY;
            return {
              left: b.left,
              top: b.top - p,
              right: b.right,
              bottom: b.bottom + p,
            };
          })
        : null;
    const counts = renderDomSurfacesToCache(
      domCacheCanvas,
      domCacheCtx,
      controllerRegistry,
      dpr,
      vw,
      vh,
      bw,
      ch,
      -domPadY,
      vh + domPadY,
      paddedClusterBoxes,
      domBelowCtx,
      cachedUserBgCanvas,
      -domPadY
    );
    domBelowHasContent = counts.belowCount > 0;
    domCacheHasContent = counts.aboveCount > 0;
    domCacheScrollY = curScrollY;
    domCacheDirty = false;
  }

  // Fast path: if no DOM elements intersect the active glass clusters and a full-viewport
  // user background canvas exists, upload that canvas directly to WebGL (zero 2D copy!).
  if (
    !domCacheHasContent &&
    !domBelowHasContent &&
    isFullViewportCanvas(cachedUserBgCanvas, vw, vh)
  ) {
    return cachedUserBgCanvas;
  }

  stageCtx.clearRect(0, 0, bw, bh);
  const bodyBg = getBodyBg();
  if (bodyBg && bodyBg !== 'transparent') {
    stageCtx.fillStyle = bodyBg;
    stageCtx.fillRect(0, 0, bw, bh);
  }

  const domDyPx = Math.round((domCacheScrollY - curScrollY - domPadY) * dpr);
  if (domBelowHasContent && domBelowCanvas) {
    stageCtx.drawImage(domBelowCanvas, 0, domDyPx);
  }

  if (cachedUserBgCanvas && cachedUserBgCanvas.width > 0 && cachedUserBgCanvas.height > 0) {
    try {
      const cr = cachedUserBgCanvas.getBoundingClientRect();
      if (cr.width > 0 && cr.height > 0) {
        stageCtx.drawImage(
          cachedUserBgCanvas,
          Math.round(cr.left * dpr),
          Math.round(cr.top * dpr),
          Math.round(cr.width * dpr),
          Math.round(cr.height * dpr)
        );
      }
    } catch {
      // Ignore cross-origin canvas
    }
  }

  if (domCacheHasContent && domCacheCanvas) {
    stageCtx.drawImage(domCacheCanvas, 0, domDyPx);
  }
  return stageCanvas;
}

function getClipRect(ctrl) {
  const el = ctrl.element;
  if (!el || typeof window === 'undefined') return null;

  if (!ctrl._clipAncestors) {
    const ancestors = [];
    let scrollContainer = null;
    let cur = el.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      const st = window.getComputedStyle(cur);
      const ov = st.overflow;
      const ovX = st.overflowX;
      const ovY = st.overflowY;
      const isScrollable =
        ov === 'scroll' || ov === 'auto' || ov === 'overlay' ||
        ovX === 'scroll' || ovX === 'auto' || ovX === 'overlay' ||
        ovY === 'scroll' || ovY === 'auto' || ovY === 'overlay';
      if (
        isScrollable ||
        ov === 'hidden' || ov === 'clip' ||
        ovX === 'hidden' || ovX === 'clip' ||
        ovY === 'hidden' || ovY === 'clip'
      ) {
        ancestors.push(cur);
        if (!scrollContainer && isScrollable) {
          scrollContainer = cur;
        }
      }
      cur = cur.parentElement;
    }
    ctrl._clipAncestors = ancestors;
    ctrl._scrollContainer = scrollContainer;
  }

  const list = ctrl._clipAncestors;
  if (list.length === 0) return null;

  let left = -Infinity;
  let top = -Infinity;
  let right = Infinity;
  let bottom = Infinity;

  for (let i = 0; i < list.length; i++) {
    const anc = list[i];
    if (!anc.isConnected) {
      ctrl._clipAncestors = null;
      return getClipRect(ctrl);
    }
    const ar = anc.getBoundingClientRect();
    const cLeft = ar.left + anc.clientLeft;
    const cTop = ar.top + anc.clientTop;
    const cRight = cLeft + anc.clientWidth;
    const cBottom = cTop + anc.clientHeight;
    if (cLeft > left) left = cLeft;
    if (cTop > top) top = cTop;
    if (cRight < right) right = cRight;
    if (cBottom < bottom) bottom = cBottom;
  }

  return { left, top, right, bottom };
}

let lastRenderScrollX = 0;
let lastRenderScrollY = 0;

function renderAllActiveLenses() {
  rafScheduled = false;
  if (typeof document === 'undefined' || controllerRegistry.size === 0) {
    for (const layer of zLayers.values()) {
      if (layer.canvas.style.visibility !== 'hidden') {
        layer.canvas.style.visibility = 'hidden';
      }
    }
    return;
  }

  const curScrollX = window.scrollX || 0;
  const curScrollY = window.scrollY || 0;
  if (curScrollX !== lastRenderScrollX || curScrollY !== lastRenderScrollY) {
    if (curScrollX !== lastRenderScrollX) domCacheDirty = true;
    lastRenderScrollX = curScrollX;
    lastRenderScrollY = curScrollY;
    for (const ctrl of controllerRegistry) ctrl.invalidateRect();
    stageDirty = true;
  }

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const isScrolling = now - lastScrollEventTime < 150;
  const inAnimWindow = activeTransitionCount > 0 || now < animationWindowUntil;
  if (inAnimWindow) {
    if (!isScrolling) {
      domCacheDirty = true;
    }
    stageDirty = true;
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const visible = [];
  let maxFrosted = 0;
  let activeDpr = 0;
  let maxDomPad = 0;

  for (const ctrl of controllerRegistry) {
    if (!ctrl._mounted || !ctrl.enabled || !ctrl.element) {
      continue;
    }
    let inActiveScroll = false;
    if (activeScrollContainers.size > 0) {
      if (ctrl._scrollContainer && activeScrollContainers.has(ctrl._scrollContainer)) {
        inActiveScroll = true;
      } else if (ctrl._inViewport === false) {
        for (const sc of activeScrollContainers.keys()) {
          if (sc.contains(ctrl.element)) {
            ctrl._scrollContainer = sc;
            inActiveScroll = true;
            break;
          }
        }
      }
    }
    if (ctrl._inViewport === false && !inActiveScroll) {
      continue;
    }
    const r = ctrl.getRect ? ctrl.getRect() : ctrl.element.getBoundingClientRect();
    if (!r || r.width <= 4 || r.height <= 4) continue;
    const margin = (ctrl.options.fusionDistance ?? DEFAULT_FUSION_DISTANCE) > 0 ? DEFAULT_FUSION_DISTANCE : 0;
    if (
      r.bottom < -margin ||
      r.top > vh + margin ||
      r.right < -margin ||
      r.left > vw + margin
    ) {
      continue;
    }
    const clipRect = getClipRect(ctrl);
    if (
      clipRect &&
      (r.right <= clipRect.left ||
        r.left >= clipRect.right ||
        r.bottom <= clipRect.top ||
        r.top >= clipRect.bottom)
    ) {
      continue;
    }
    if (ctrl.options.frosted > maxFrosted) {
      maxFrosted = ctrl.options.frosted;
    }
    if (ctrl.options.dpr > 0 && activeDpr === 0) {
      activeDpr = ctrl.options.dpr;
    }
    if (inActiveScroll) {
      ctrl._inViewport = true;
    }
    visible.push({ ctrl, rect: r, clipRect });
  }

  if (visible.length === 0) {
    activeClusterBoxes = [];
    for (const layer of zLayers.values()) {
      if (layer.canvas.style.visibility !== 'hidden') {
        layer.canvas.style.visibility = 'hidden';
      }
    }
    for (const proxy of parentProxies.values()) {
      if (proxy.canvas.style.visibility !== 'hidden') {
        proxy.canvas.style.visibility = 'hidden';
      }
    }
    for (const proxy of selfProxies.values()) {
      if (proxy.canvas.style.visibility !== 'hidden') {
        proxy.canvas.style.visibility = 'hidden';
      }
    }
    return;
  }

  const dpr = getDevicePixelRatio(activeDpr, maxFrosted);
  const bufW = Math.max(1, Math.round(vw * dpr));
  const bufH = Math.max(1, Math.round(vh * dpr));

  const nextFusedPairs = new Set();
  const n = visible.length;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;

  function find(i) {
    while (parent[i] !== i) i = parent[i];
    return i;
  }
  function union(i, j) {
    const ri = find(i);
    const rj = find(j);
    if (ri !== rj) parent[ri] = rj;
  }

  for (let i = 0; i < n; i++) {
    const zI = visible[i].ctrl._cachedZIndex ?? 20;
    const threshI = visible[i].ctrl.options.fusionDistance ?? DEFAULT_FUSION_DISTANCE;
    if (threshI <= 0) continue;
    for (let j = i + 1; j < n; j++) {
      const zJ = visible[j].ctrl._cachedZIndex ?? 20;
      if (zI !== zJ) continue;
      if (visible[i].ctrl._scrollContainer !== visible[j].ctrl._scrollContainer) continue;

      const threshJ = visible[j].ctrl.options.fusionDistance ?? DEFAULT_FUSION_DISTANCE;
      if (threshJ <= 0) continue;
      const baseThresh = Math.max(threshI, threshJ);
      const idA = visible[i].ctrl._id || (i + 1);
      const idB = visible[j].ctrl._id || (j + 1);
      const pairKey = idA < idB ? `${idA}:${idB}` : `${idB}:${idA}`;

      const wasFused = activeFusedPairs.has(pairKey);
      const exitThresh = baseThresh + 16;
      const currentThresh = wasFused ? exitThresh : baseThresh;

      const dist = getRectDistance(visible[i].rect, visible[j].rect);
      if (dist < currentThresh) {
        nextFusedPairs.add(pairKey);
        union(i, j);
      }
    }
  }

  activeFusedPairs = nextFusedPairs;

  const clusterGroups = new Map();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    if (!clusterGroups.has(root)) clusterGroups.set(root, []);
    clusterGroups.get(root).push(visible[i]);
  }

  const isolated = [];
  for (const group of clusterGroups.values()) {
    if (group.length === 1) isolated.push(group[0]);
  }

  ensureStageBuffers(activeDpr);

  let minLensY = vh;
  let maxLensY = 0;
  for (let i = 0; i < n; i++) {
    const r = visible[i].rect;
    if (r.top < minLensY) minLensY = r.top;
    if (r.bottom > maxLensY) maxLensY = r.bottom;
  }
  const scanMinY = Math.max(-40, Math.floor(minLensY - 40));
  const scanMaxY = Math.min(vh + 40, Math.ceil(maxLensY + 40));

  for (let i = 0; i < n; i++) {
    const item = visible[i];
    item.ctrl._fused = true;
    if (item.ctrl._canvas && item.ctrl._canvas.style.visibility !== 'hidden') {
      item.ctrl._canvas.style.visibility = 'hidden';
    }
    if (item.ctrl._ctx && item.ctrl._canvas) {
      item.ctrl._ctx.clearRect(0, 0, item.ctrl._canvas.width, item.ctrl._canvas.height);
    }
    if (item.ctrl.element && item.ctrl.element.style.boxShadow !== 'none') {
      item.ctrl.element.style.boxShadow = 'none';
    }
  }

  const clustersByZ = new Map();
  const nextClusterBoxes = [];
  const nextDomCaptureBoxes = [];

  for (const group of clusterGroups.values()) {
    let minCssX = Infinity,
      minCssY = Infinity,
      maxCssX = -Infinity,
      maxCssY = -Infinity;
    let maxRim = 16;

    for (let i = 0; i < group.length; i++) {
      const r = group[i].rect;
      if (r.left < minCssX) minCssX = r.left;
      if (r.top < minCssY) minCssY = r.top;
      if (r.right > maxCssX) maxCssX = r.right;
      if (r.bottom > maxCssY) maxCssY = r.bottom;
      const rimVal = group[i].ctrl.options.rim;
      if (typeof rimVal === 'number' && rimVal > maxRim) maxRim = rimVal;
    }

    let easedFusionSpan = 0;
    if (group.length > 1) {
      let groupMinDist = Infinity;
      let groupThresh = DEFAULT_FUSION_DISTANCE;
      for (let gi = 0; gi < group.length; gi++) {
        const tI = group[gi].ctrl.options.fusionDistance || DEFAULT_FUSION_DISTANCE;
        for (let gj = gi + 1; gj < group.length; gj++) {
          const d = getRectDistance(group[gi].rect, group[gj].rect);
          if (d < groupMinDist) {
            groupMinDist = d;
            groupThresh = Math.max(tI, group[gj].ctrl.options.fusionDistance || DEFAULT_FUSION_DISTANCE);
          }
        }
      }
      const clampedDist = Math.max(0, Math.min(groupMinDist, groupThresh));
      const tRamp = 1.0 - clampedDist / groupThresh;
      const bridgeRamp = tRamp * tRamp * (3.0 - 2.0 * tRamp);
      easedFusionSpan = Math.round(groupThresh * bridgeRamp);
    }

    const cssPad = Math.max(maxRim + 16, 52);
    let boxLeft = minCssX - cssPad;
    let boxTop = minCssY - cssPad;
    let boxRight = maxCssX + cssPad;
    let boxBottom = maxCssY + cssPad;

    // Intersect cluster scissor box with visible scroll/overflow container clip bounds
    let hasUnclipped = false;
    let clipL = Infinity;
    let clipT = Infinity;
    let clipR = -Infinity;
    let clipB = -Infinity;
    for (let i = 0; i < group.length; i++) {
      const cr = group[i].clipRect;
      if (!cr) {
        hasUnclipped = true;
        break;
      }
      if (cr.left < clipL) clipL = cr.left;
      if (cr.top < clipT) clipT = cr.top;
      if (cr.right > clipR) clipR = cr.right;
      if (cr.bottom > clipB) clipB = cr.bottom;
    }
    if (!hasUnclipped) {
      if (clipL > boxLeft) boxLeft = clipL;
      if (clipT > boxTop) boxTop = clipT;
      if (clipR < boxRight) boxRight = clipR;
      if (clipB < boxBottom) boxBottom = clipB;
    }

    if (boxRight <= boxLeft || boxBottom <= boxTop) continue;

    nextClusterBoxes.push({
      left: boxLeft,
      top: boxTop,
      right: boxRight,
      bottom: boxBottom
    });

    const scissorX = Math.max(0, Math.floor(boxLeft * dpr));
    const scissorY = Math.max(0, Math.floor(bufH - boxBottom * dpr));
    const scissorW = Math.min(bufW - scissorX, Math.ceil((boxRight - boxLeft) * dpr));
    const scissorH = Math.min(bufH - scissorY, Math.ceil((boxBottom - boxTop) * dpr));
    if (scissorW <= 0 || scissorH <= 0) continue;

    const elements = group.map(({ ctrl, rect }) => ({
      x: rect.left,
      y: rect.top,
      w: rect.width,
      h: rect.height,
      borderRadius: ctrl._getRadius(),
      shape: ctrl._getShape(),
      tint: ctrl._tint,
      fused: group.length > 1
    }));

    const primaryCtrl = group[group.length - 1].ctrl;
    const zIndex = primaryCtrl._cachedZIndex ?? 20;
    let groupDomPad = DEFAULT_DOM_PAD_Y;
    if (group.length > 0) {
      groupDomPad = 0;
      for (let gi = 0; gi < group.length; gi++) {
        const p = group[gi].ctrl.options.domCachePad;
        const padVal = typeof p === 'number' ? p : DEFAULT_DOM_PAD_Y;
        if (padVal > groupDomPad) groupDomPad = padVal;
      }
    }
    if (groupDomPad > maxDomPad) maxDomPad = groupDomPad;
    let isHollowClear = true;
    for (let gi = 0; gi < group.length; gi++) {
      const gc = group[gi].ctrl;
      if ((gc.options.frosted || 0) > 0 || (gc._tint && gc._tint[3] > 0.001)) {
        isHollowClear = false;
        break;
      }
    }

    if (isHollowClear) {
      const holes = [];
      const fusionPad = group.length > 1 ? easedFusionSpan * 0.72 : 0;
      for (let gi = 0; gi < group.length; gi++) {
        const gItem = group[gi];
        const gc = gItem.ctrl;
        const elR = gItem.rect;
        const rimPad = (gc.options.rim || 16) + 4;
        const inset = Math.max(rimPad, gc._getRadius() || 0);
        const hole = {
          l: elR.left + inset,
          t: elR.top + inset,
          r: elR.right - inset,
          b: elR.bottom - inset
        };
        if (hole.r <= hole.l + 4 || hole.b <= hole.t + 4) continue;
        let valid = true;
        if (group.length > 1) {
          for (let gj = 0; gj < group.length; gj++) {
            if (gi === gj) continue;
            const nR = group[gj].rect;
            const nPad = fusionPad + ((group[gj].ctrl.options.rim || 16) + 4);
            if (!trimHoleAgainstNeighbor(hole, nR.left - nPad, nR.top - nPad, nR.right + nPad, nR.bottom + nPad)) {
              valid = false;
              break;
            }
          }
        }
        if (valid) holes.push(hole);
      }
      if (holes.length > 0) {
        const subRects = subtractHolesFromBox(boxLeft, boxTop, boxRight, boxBottom, holes);
        for (let si = 0; si < subRects.length; si++) {
          const sr = subRects[si];
          nextDomCaptureBoxes.push({ left: sr.l, top: sr.t, right: sr.r, bottom: sr.b, pad: groupDomPad });
        }
      } else {
        nextDomCaptureBoxes.push({ left: boxLeft, top: boxTop, right: boxRight, bottom: boxBottom, pad: groupDomPad });
      }
    } else {
      nextDomCaptureBoxes.push({ left: boxLeft, top: boxTop, right: boxRight, bottom: boxBottom, pad: groupDomPad });
    }

    const useSelfProxy = Boolean(isIOSDevice() && group.length === 1);

    if (!clustersByZ.has(zIndex)) {
      clustersByZ.set(zIndex, []);
    }
    clustersByZ.get(zIndex).push({
      elements,
      hasFused: group.length > 1,
      _ctrls: group.map((g) => g.ctrl),
      _anchorCtrl: primaryCtrl,
      _anchorLeft: group[group.length - 1].rect.left,
      _anchorTop: group[group.length - 1].rect.top,
      _elemRect: group[0].rect,
      _useSelfProxy: useSelfProxy,
      _useParentProxy: Boolean(
        useSelfProxy ||
        primaryCtrl._scrollContainer ||
        (primaryCtrl.element &&
          primaryCtrl.element.parentElement &&
          primaryCtrl.element.parentElement !== document.body &&
          primaryCtrl.element.parentElement !== document.documentElement)
      ),
      _boxLeft: boxLeft,
      _boxTop: boxTop,
      _boxRight: boxRight,
      _boxBottom: boxBottom,
      options: {
        ...primaryCtrl.options,
        fusionDistance: easedFusionSpan
      },
      areaOriginX: 0,
      areaOriginY: 0,
      scissorX,
      scissorY,
      scissorW,
      scissorH
    });
  }

  // If any cluster moved outside previously captured bounds, force stage recapture
  if (!stageDirty || !domCacheDirty) {
    for (let i = 0; i < nextClusterBoxes.length; i++) {
      const nb = nextClusterBoxes[i];
      let covered = false;
      for (let j = 0; j < activeClusterBoxes.length; j++) {
        const ob = activeClusterBoxes[j];
        if (nb.left >= ob.left && nb.right <= ob.right && nb.top >= ob.top && nb.bottom <= ob.bottom) {
          covered = true;
          break;
        }
      }
      if (!covered) {
        stageDirty = true;
        break;
      }
    }
  }

  activeClusterBoxes = nextClusterBoxes;

  let anyMissingTex = false;
  for (const zIndex of clustersByZ.keys()) {
    const layer = zLayers.get(zIndex);
    if (!layer || !layer.renderer.hasSourceTex) {
      anyMissingTex = true;
      break;
    }
  }

  if (activeDomPadY !== maxDomPad) {
    activeDomPadY = maxDomPad;
    domCacheDirty = true;
    stageDirty = true;
  }

  let activeSourceCanvas = stageCanvas;
  const needsCapture = stageDirty || !stageCanvas || !stageCtx || anyMissingTex;
  if (needsCapture) {
    activeSourceCanvas = captureViewportStage(activeDpr, scanMinY, scanMaxY, nextDomCaptureBoxes, maxFrosted, maxDomPad) || stageCanvas;
    stageDirty = false;
  } else if (
    !domCacheHasContent &&
    !domBelowHasContent &&
    isFullViewportCanvas(cachedUserBgCanvas, vw, vh)
  ) {
    activeSourceCanvas = cachedUserBgCanvas;
  }

  // Render z-index layers in ascending order so higher-z glass can refract lower-z glass + its DOM content
  const sortedZEntries = [...clustersByZ.entries()].sort((a, b) => a[0] - b[0]);
  const activeProxyCtrls = new Set();
  const activeSelfProxyCtrls = new Set();

  // Hide fixed layers with no fixed clusters
  for (const [zIndex, layer] of zLayers.entries()) {
    const zClusters = clustersByZ.get(zIndex);
    const hasFixed = zClusters && zClusters.some((c) => !c._useParentProxy);
    if (!hasFixed && layer.canvas.style.visibility !== 'hidden') {
      layer.canvas.style.visibility = 'hidden';
    }
  }

  let webglFallbackNeeded = false;
  const renderedLowerItems = []; // { canvas, isProxy, boxLeft, boxTop, boxRight, boxBottom, ctrls }

  for (let zi = 0; zi < sortedZEntries.length; zi++) {
    const [zIndex, zClusters] = sortedZEntries[zi];

    // Check if any previously rendered lower-zIndex glass overlaps this zIndex layer
    let layerSourceCanvas = activeSourceCanvas;
    let layerSourceDirty = needsCapture;
    if (renderedLowerItems.length > 0) {
      const overlappingLower = [];
      const higherGlassBoxes = [];
      for (let hi = 0; hi < zClusters.length; hi++) {
        const hc = zClusters[hi];
        const hPad = (hc.options && hc.options.rim) || 16;
        for (let ei = 0; ei < hc.elements.length; ei++) {
          const el = hc.elements[ei];
          higherGlassBoxes.push({
            left: el.x - hPad,
            top: el.y - hPad,
            right: el.x + el.w + hPad,
            bottom: el.y + el.h + hPad
          });
        }
      }

      for (let li = 0; li < renderedLowerItems.length; li++) {
        const lower = renderedLowerItems[li];
        const lL = lower.elemLeft ?? lower.boxLeft;
        const lT = lower.elemTop ?? lower.boxTop;
        const lR = lower.elemRight ?? lower.boxRight;
        const lB = lower.elemBottom ?? lower.boxBottom;
        let hits = false;
        for (let hi = 0; hi < higherGlassBoxes.length; hi++) {
          const hb = higherGlassBoxes[hi];
          if (!(lR <= hb.left || lL >= hb.right || lB <= hb.top || lT >= hb.bottom)) {
            hits = true;
            break;
          }
        }
        if (hits) overlappingLower.push(lower);
      }

      if (overlappingLower.length > 0) {
        if (!layeredStageCanvas) {
          layeredStageCanvas = document.createElement('canvas');
          layeredStageCtx = layeredStageCanvas.getContext('2d', { alpha: true });
        }
        if (layeredStageCanvas.width !== bufW || layeredStageCanvas.height !== bufH) {
          layeredStageCanvas.width = bufW;
          layeredStageCanvas.height = bufH;
        }
        layeredStageCtx.clearRect(0, 0, bufW, bufH);
        layeredStageCtx.drawImage(activeSourceCanvas, 0, 0);

        const flushLowerGroup = (groupCanvases, groupRoots) => {
          const drawnNonProxy = new Set();
          for (let gi = 0; gi < groupCanvases.length; gi++) {
            const lower = groupCanvases[gi];
            if (!lower.canvas) continue;
            if (lower.isProxy) {
              layeredStageCtx.drawImage(
                lower.canvas,
                Math.round(lower.boxLeft * dpr),
                Math.round(lower.boxTop * dpr)
              );
            } else if (!drawnNonProxy.has(lower.canvas)) {
              drawnNonProxy.add(lower.canvas);
              layeredStageCtx.drawImage(lower.canvas, 0, 0);
            }
          }
          if (groupRoots.length > 0) {
            renderGlassSubtreesToCanvas(
              layeredStageCanvas,
              layeredStageCtx,
              groupRoots,
              dpr,
              vw,
              vh,
              bufW,
              bufH,
              scanMinY,
              scanMaxY,
              higherGlassBoxes
            );
          }
        };

        let curGroupZ = null;
        let groupCanvases = [];
        let groupRoots = [];
        for (let oi = 0; oi < overlappingLower.length; oi++) {
          const lower = overlappingLower[oi];
          if (curGroupZ !== null && lower.zIndex !== curGroupZ) {
            flushLowerGroup(groupCanvases, groupRoots);
            groupCanvases = [];
            groupRoots = [];
          }
          curGroupZ = lower.zIndex;
          groupCanvases.push(lower);
          for (let ci = 0; ci < lower.ctrls.length; ci++) {
            const lc = lower.ctrls[ci];
            if (lc && lc.element) groupRoots.push(lc.element);
          }
        }
        if (groupCanvases.length > 0) {
          flushLowerGroup(groupCanvases, groupRoots);
        }
        layerSourceCanvas = layeredStageCanvas;
        layerSourceDirty = true;
      }
    }

    const fixedClusters = [];
    const parentClusters = [];
    for (let i = 0; i < zClusters.length; i++) {
      const c = zClusters[i];
      if (c._useParentProxy) {
        parentClusters.push(c);
        if (c._useSelfProxy) {
          activeSelfProxyCtrls.add(c._ctrls[0]);
        } else {
          activeProxyCtrls.add(c._ctrls[0]);
        }
      } else {
        fixedClusters.push(c);
      }
    }

    if (fixedClusters.length > 0) {
      const layer = ensureZLayer(zIndex, bufW, bufH);
      if (!layer) {
        webglFallbackNeeded = true;
      } else {
        if (layer.canvas.style.visibility !== 'visible') {
          layer.canvas.style.visibility = 'visible';
        }
        if (layer.canvas.style.transform) {
          layer.canvas.style.transform = '';
        }
        layer._anchors = fixedClusters.map((c) => ({
          ctrl: c._anchorCtrl,
          left: c._anchorLeft,
          top: c._anchorTop
        }));
        const primaryOpts = fixedClusters[0].options;
        let layerMaxFrosted = 0;
        for (let fi = 0; fi < fixedClusters.length; fi++) {
          const f = (fixedClusters[fi].options && fixedClusters[fi].options.frosted) || 0;
          if (f > layerMaxFrosted) layerMaxFrosted = f;
        }
        layer.renderer.render({
          sourceCanvas: layerSourceCanvas,
          clusters: fixedClusters,
          options: {
            ...primaryOpts,
            frosted: layerMaxFrosted
          },
          dpr,
          sourceCanvasDirty: layerSourceDirty
        });
        for (let fi = 0; fi < fixedClusters.length; fi++) {
          const fc = fixedClusters[fi];
          renderedLowerItems.push({
            canvas: layer.canvas,
            isProxy: false,
            boxLeft: fc._boxLeft,
            boxTop: fc._boxTop,
            boxRight: fc._boxRight,
            boxBottom: fc._boxBottom,
            elemLeft: fc._elemRect ? fc._elemRect.left : fc._boxLeft,
            elemTop: fc._elemRect ? fc._elemRect.top : fc._boxTop,
            elemRight: fc._elemRect ? fc._elemRect.right : fc._boxRight,
            elemBottom: fc._elemRect ? fc._elemRect.bottom : fc._boxBottom,
            zIndex,
            ctrls: fc._ctrls
          });
        }
      }
    }

    if (parentClusters.length > 0) {
      const offscreen = ensureOffscreenParentLayer(bufW, bufH);
      if (!offscreen) {
        webglFallbackNeeded = true;
      } else {
        for (let i = 0; i < parentClusters.length; i++) {
          const c = parentClusters[i];
          offscreen.renderer.render({
            sourceCanvas: layerSourceCanvas,
            clusters: [c],
            options: {
              ...c.options,
              frosted: (c.options && c.options.frosted) || 0
            },
            dpr,
            sourceCanvasDirty: i === 0 ? layerSourceDirty : false
          });

          const proxy = c._useSelfProxy && c._elemRect
            ? ensureSelfProxy(
                c._ctrls[0],
                c._elemRect,
                c._boxLeft,
                c._boxTop,
                c._boxRight,
                c._boxBottom,
                dpr
              )
            : ensureParentProxy(
                c._ctrls,
                c._boxLeft,
                c._boxTop,
                c._boxRight,
                c._boxBottom,
                dpr
              );
          blitClusterToProxy(proxy, c, offscreen.canvas, bufW, bufH, dpr, renderedLowerItems, zIndex);
        }
      }
    }
  }

  // Hide parent & self proxies not active this frame
  for (const [ctrl, proxy] of parentProxies.entries()) {
    if (!activeProxyCtrls.has(ctrl) && proxy.canvas.style.visibility !== 'hidden') {
      proxy.canvas.style.visibility = 'hidden';
    }
  }
  for (const [ctrl, proxy] of selfProxies.entries()) {
    if (!activeSelfProxyCtrls.has(ctrl) && proxy.canvas.style.visibility !== 'hidden') {
      proxy.canvas.style.visibility = 'hidden';
    }
  }

  if (webglFallbackNeeded) {
    if (stageCtx && activeSourceCanvas && activeSourceCanvas !== stageCanvas) {
      stageCtx.clearRect(0, 0, bufW, bufH);
      stageCtx.drawImage(activeSourceCanvas, 0, 0, bufW, bufH);
    }
    for (let i = 0; i < isolated.length; i++) {
      const { ctrl, rect } = isolated[i];
      if (ctrl._ensureFallbackCanvas()) {
        if (ctrl._canvas) ctrl._canvas.style.visibility = 'visible';
        renderIsolatedController(ctrl, rect, { stageCtx, blurCtx: stageCtx });
      }
    }
  }

  if (inAnimWindow) {
    scheduleStageRedraw(true);
  }
}

exports.scheduleStageRedraw = function scheduleStageRedraw(dirty = false) {
  if (dirty) stageDirty = true;
  if (typeof window === 'undefined') return;
  if (rafScheduled) return;
  rafScheduled = true;
  rafId = window.requestAnimationFrame(renderAllActiveLenses);
}

exports.redrawStageNow = function redrawStageNow(dirty = false) {
  if (dirty) stageDirty = true;
  if (typeof window === 'undefined') return;
  if (rafScheduled) {
    window.cancelAnimationFrame(rafId);
    rafScheduled = false;
  }
  renderAllActiveLenses();
}

function isNearActiveCluster(target) {
  if (!target || typeof target.getBoundingClientRect !== 'function') return false;
  if (activeClusterBoxes.length === 0) return false;
  for (const ctrl of controllerRegistry) {
    if (ctrl.element === target || (ctrl.element && ctrl.element.contains(target))) {
      return false;
    }
  }
  const r = target.getBoundingClientRect();
  for (let i = 0; i < activeClusterBoxes.length; i++) {
    const b = activeClusterBoxes[i];
    if (!(r.left > b.right || r.right < b.left || r.top > b.bottom || r.bottom < b.top)) {
      return true;
    }
  }
  return false;
}

function triggerAnimationWindow(durationMs = 400) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  animationWindowUntil = Math.max(animationWindowUntil, now + durationMs);
  if (now - lastScrollEventTime >= 150) {
    domCacheDirty = true;
  }
  stageDirty = true;
  scheduleStageRedraw(true);
}

exports.attachGlobalStageListeners = function attachGlobalStageListeners() {
  if (listenersAttached || typeof window === 'undefined') return;
  listenersAttached = true;

  stageDirty = true;
  domCacheDirty = true;
  scheduleStageRedraw(true);

  if (document.readyState !== 'complete') {
    const onFullLoad = () => {
      cachedBodyBg = '';
      domCacheDirty = true;
      stageDirty = true;
      scheduleStageRedraw(true);
    };
    window.addEventListener('DOMContentLoaded', onFullLoad, { once: true });
    window.addEventListener('load', onFullLoad, { once: true });
  }

  let scrollRestTimer = null;
  const onScroll = (e) => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    lastScrollEventTime = now;
    const target = e && e.target;
    const isWindowScroll =
      !target ||
      target === document ||
      target === window ||
      target === document.documentElement;

    if (!isWindowScroll && target.nodeType === 1) {
      activeScrollContainers.set(target, now + 180);
      domCacheDirty = true;
    } else {
      const curX = window.scrollX || 0;
      const curY = window.scrollY || 0;
      if (curX === lastRenderScrollX && curY === lastRenderScrollY) {
        return;
      }
      if (Math.abs(curY - domCacheScrollY) > Math.max(0, activeDomPadY - 40)) {
        domCacheDirty = true;
      }
    }

    for (const ctrl of controllerRegistry) ctrl.invalidateRect();
    stageDirty = true;
    scheduleStageRedraw(true);

    if (scrollRestTimer) clearTimeout(scrollRestTimer);
    scrollRestTimer = setTimeout(() => {
      const restNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const hadInner = activeScrollContainers.size > 0;
      for (const [el, until] of activeScrollContainers.entries()) {
        if (until <= restNow) activeScrollContainers.delete(el);
      }
      for (const ctrl of controllerRegistry) ctrl.invalidateRect();
      if (hadInner) domCacheDirty = true;
      stageDirty = true;
      scheduleStageRedraw(true);
    }, 120);
  };

  const onResize = () => {
    for (const ctrl of controllerRegistry) {
      ctrl.invalidateRect();
      ctrl._clipAncestors = null;
    }
    cachedBodyBg = '';
    domCacheDirty = true;
    stageDirty = true;
    scheduleStageRedraw(true);
  };

  window.addEventListener('scroll', onScroll, { passive: true, capture: true });
  window.addEventListener('resize', onResize, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', onResize, { passive: true });
  }

  // Track CSS transitions & animations in elements near active glass clusters
  const onAnimStart = (e) => {
    if (controllerRegistry.size > 0 && isNearActiveCluster(e.target)) {
      activeTransitionCount++;
      triggerAnimationWindow(450);
    }
  };
  const onAnimEnd = (e) => {
    if (activeTransitionCount > 0) {
      activeTransitionCount = Math.max(0, activeTransitionCount - 1);
    }
    if (controllerRegistry.size > 0 && isNearActiveCluster(e.target)) {
      triggerAnimationWindow(120);
    }
  };

  document.addEventListener('transitionstart', onAnimStart, { passive: true });
  document.addEventListener('transitionend', onAnimEnd, { passive: true });
  document.addEventListener('transitioncancel', onAnimEnd, { passive: true });
  document.addEventListener('animationstart', onAnimStart, { passive: true });
  document.addEventListener('animationend', onAnimEnd, { passive: true });

  let lastAmbientTime = 0;
  const ambientInterval = isMobileDevice() ? 33 : 0;
  const ambientTick = (timestamp) => {
    if (controllerRegistry.size > 0 && hasLiveBackgroundCanvas()) {
      let anyVisible = false;
      for (const ctrl of controllerRegistry) {
        if (ctrl._mounted && ctrl.enabled) {
          anyVisible = true;
          break;
        }
      }
      if (anyVisible && (ambientInterval === 0 || timestamp - lastAmbientTime >= ambientInterval)) {
        lastAmbientTime = timestamp;
        stageDirty = true;
        scheduleStageRedraw(true);
      }
    }
    window.requestAnimationFrame(ambientTick);
  };
  window.requestAnimationFrame(ambientTick);
}
