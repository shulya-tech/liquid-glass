/**
 * Stage Compositor & Island Cluster Manager
 * Hardware-accelerated Screen-Space WebGL with per-z-index layering.
 * Restricts DOM capture and GPU rendering strictly to active cluster regions.
 */

const { DEFAULT_FUSION_DISTANCE } = require('./options.cjs');
const { getDevicePixelRatio,
  hasLiveBackgroundCanvas,
  getRectDistance } = require('./dom.cjs');
const { renderDomSurfacesToCache } = require('./dom-cache.cjs');
const { renderIsolatedController } = require('../canvas2d/isolated.cjs');
const { WebGLGlassRenderer } = require('../webgl/renderer.cjs');

const controllerRegistry = exports.controllerRegistry = new Set();

let stageCanvas = null;
let stageCtx = null;
let domCacheCanvas = null;
let domCacheCtx = null;
let domBelowCanvas = null;
let domBelowCtx = null;
let domCacheDirty = true;
let domCacheHasContent = false;
let domBelowHasContent = false;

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

function ensureStageBuffers(customDpr = 0) {
  if (typeof document === 'undefined') return false;
  const dpr = getDevicePixelRatio(customDpr);
  const docEl = document.documentElement;
  const vw = window.innerWidth || (docEl ? docEl.clientWidth : 1024);
  const vh = window.innerHeight || (docEl ? docEl.clientHeight : 768);
  const bufW = Math.max(1, Math.round(vw * dpr));
  const bufH = Math.max(1, Math.round(vh * dpr));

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
    if (domCacheCanvas) {
      domCacheCanvas.width = bufW;
      domCacheCanvas.height = bufH;
      domCacheDirty = true;
    }
    if (domBelowCanvas) {
      domBelowCanvas.width = bufW;
      domBelowCanvas.height = bufH;
      domCacheDirty = true;
    }
    stageDirty = true;
  }

  return true;
}

exports.setUseWebGL = function setUseWebGL() {
  scheduleStageRedraw();
}

exports.isWebGLActive = function isWebGLActive() {
  for (const layer of zLayers.values()) {
    if (layer.renderer) return true;
  }
  return false;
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

function captureViewportStage(customDpr = 0, scanMinY = -40, scanMaxY = 0, clusterBoxes = null) {
  if (!ensureStageBuffers(customDpr)) return;
  const dpr = getDevicePixelRatio(customDpr);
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

  if (domCacheDirty || !domCacheCanvas) {
    const counts = renderDomSurfacesToCache(
      domCacheCanvas,
      domCacheCtx,
      controllerRegistry,
      dpr,
      vw,
      vh,
      bw,
      bh,
      scanMinY,
      effMaxY,
      clusterBoxes,
      domBelowCtx,
      cachedUserBgCanvas
    );
    domBelowHasContent = counts.belowCount > 0;
    domCacheHasContent = counts.aboveCount > 0;
    domCacheDirty = false;
  }

  // Fast path: if no DOM elements intersect the active glass clusters and a full-viewport
  // user background canvas exists, upload that canvas directly to WebGL (zero 2D copy!).
  if (
    !domCacheHasContent &&
    !domBelowHasContent &&
    cachedUserBgCanvas &&
    cachedUserBgCanvas.width === bw &&
    cachedUserBgCanvas.height === bh
  ) {
    return cachedUserBgCanvas;
  }

  stageCtx.clearRect(0, 0, bw, bh);
  const bodyBg = getBodyBg();
  if (bodyBg && bodyBg !== 'transparent') {
    stageCtx.fillStyle = bodyBg;
    stageCtx.fillRect(0, 0, bw, bh);
  }

  if (domBelowHasContent && domBelowCanvas) {
    stageCtx.drawImage(domBelowCanvas, 0, 0);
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
    stageCtx.drawImage(domCacheCanvas, 0, 0);
  }
  return stageCanvas;
}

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

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const inAnimWindow = activeTransitionCount > 0 || now < animationWindowUntil;
  if (inAnimWindow) {
    domCacheDirty = true;
    stageDirty = true;
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const visible = [];
  let maxFrosted = 0;
  let activeDpr = 0;

  for (const ctrl of controllerRegistry) {
    if (!ctrl._mounted || !ctrl.enabled || !ctrl.element) {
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
    if (ctrl.options.frosted > maxFrosted) {
      maxFrosted = ctrl.options.frosted;
    }
    if (ctrl.options.dpr > 0 && activeDpr === 0) {
      activeDpr = ctrl.options.dpr;
    }
    visible.push({ ctrl, rect: r });
  }

  if (visible.length === 0) {
    activeClusterBoxes = [];
    for (const layer of zLayers.values()) {
      if (layer.canvas.style.visibility !== 'hidden') {
        layer.canvas.style.visibility = 'hidden';
      }
    }
    return;
  }

  const dpr = getDevicePixelRatio(activeDpr);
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
    nextClusterBoxes.push({
      left: minCssX - cssPad,
      top: minCssY - cssPad,
      right: maxCssX + cssPad,
      bottom: maxCssY + cssPad
    });

    const scissorX = Math.max(0, Math.floor((minCssX - cssPad) * dpr));
    const scissorY = Math.max(0, Math.floor(bufH - (maxCssY + cssPad) * dpr));
    const scissorW = Math.min(bufW - scissorX, Math.ceil((maxCssX - minCssX + 2 * cssPad) * dpr));
    const scissorH = Math.min(bufH - scissorY, Math.ceil((maxCssY - minCssY + 2 * cssPad) * dpr));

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

    if (!clustersByZ.has(zIndex)) {
      clustersByZ.set(zIndex, []);
    }
    clustersByZ.get(zIndex).push({
      elements,
      hasFused: group.length > 1,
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

  activeClusterBoxes = nextClusterBoxes;

  let anyMissingTex = false;
  for (const zIndex of clustersByZ.keys()) {
    const layer = zLayers.get(zIndex);
    if (!layer || !layer.renderer.hasSourceTex) {
      anyMissingTex = true;
      break;
    }
  }

  let activeSourceCanvas = stageCanvas;
  const needsCapture = stageDirty || !stageCanvas || !stageCtx || anyMissingTex;
  if (needsCapture) {
    activeSourceCanvas = captureViewportStage(activeDpr, scanMinY, scanMaxY, activeClusterBoxes) || stageCanvas;
    stageDirty = false;
  } else if (
    !domCacheHasContent &&
    !domBelowHasContent &&
    cachedUserBgCanvas &&
    cachedUserBgCanvas.isConnected &&
    cachedUserBgCanvas.width === bufW &&
    cachedUserBgCanvas.height === bufH
  ) {
    activeSourceCanvas = cachedUserBgCanvas;
  }

  // Hide layers with no active clusters in this frame
  for (const [zIndex, layer] of zLayers.entries()) {
    if (!clustersByZ.has(zIndex) && layer.canvas.style.visibility !== 'hidden') {
      layer.canvas.style.visibility = 'hidden';
    }
  }

  let webglFallbackNeeded = false;
  for (const [zIndex, zClusters] of clustersByZ.entries()) {
    const layer = ensureZLayer(zIndex, bufW, bufH);
    if (!layer) {
      webglFallbackNeeded = true;
      continue;
    }
    if (layer.canvas.style.visibility !== 'visible') {
      layer.canvas.style.visibility = 'visible';
    }
    const primaryOpts = zClusters[0].options;
    layer.renderer.render({
      sourceCanvas: activeSourceCanvas,
      clusters: zClusters,
      options: {
        ...primaryOpts,
        frosted: maxFrosted
      },
      dpr,
      sourceCanvasDirty: needsCapture
    });
  }

  if (webglFallbackNeeded) {
    for (let i = 0; i < isolated.length; i++) {
      const { ctrl, rect } = isolated[i];
      if (ctrl._canvas) ctrl._canvas.style.visibility = 'visible';
      renderIsolatedController(ctrl, rect, { stageCtx, blurCtx: stageCtx });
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
  domCacheDirty = true;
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
  let lastScrollCacheAt = 0;
  const onScroll = () => {
    for (const ctrl of controllerRegistry) ctrl.invalidateRect();
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastScrollCacheAt >= 32) {
      lastScrollCacheAt = now;
      domCacheDirty = true;
    }
    stageDirty = true;
    scheduleStageRedraw(true);

    if (scrollRestTimer) clearTimeout(scrollRestTimer);
    scrollRestTimer = setTimeout(() => {
      for (const ctrl of controllerRegistry) ctrl.invalidateRect();
      domCacheDirty = true;
      stageDirty = true;
      scheduleStageRedraw(true);
    }, 120);
  };

  const onResize = () => {
    for (const ctrl of controllerRegistry) ctrl.invalidateRect();
    cachedBodyBg = '';
    domCacheDirty = true;
    stageDirty = true;
    scheduleStageRedraw(true);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });

  // Track hover, blur, CSS transitions & animations in elements near active glass clusters
  const onPointerHover = (e) => {
    if (controllerRegistry.size > 0 && isNearActiveCluster(e.target)) {
      triggerAnimationWindow(350);
    }
  };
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

  document.addEventListener('pointerover', onPointerHover, { passive: true });
  document.addEventListener('pointerout', onPointerHover, { passive: true });
  document.addEventListener('transitionrun', onAnimStart, { passive: true });
  document.addEventListener('transitionstart', onAnimStart, { passive: true });
  document.addEventListener('transitionend', onAnimEnd, { passive: true });
  document.addEventListener('transitioncancel', onAnimEnd, { passive: true });
  document.addEventListener('animationstart', onAnimStart, { passive: true });
  document.addEventListener('animationend', onAnimEnd, { passive: true });

  let lastAmbientTime = 0;
  const ambientTick = (timestamp) => {
    if (controllerRegistry.size > 0 && hasLiveBackgroundCanvas()) {
      if (timestamp - lastAmbientTime >= 33) {
        lastAmbientTime = timestamp;
        stageDirty = true;
        scheduleStageRedraw(true);
      }
    }
    window.requestAnimationFrame(ambientTick);
  };
  window.requestAnimationFrame(ambientTick);
}
