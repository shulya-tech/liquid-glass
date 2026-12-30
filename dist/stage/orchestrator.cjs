var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var stdin_exports = {};
__export(stdin_exports, {
  attachGlobalStageListeners: () => attachGlobalStageListeners,
  observeControllerVisibility: () => observeControllerVisibility,
  redrawStageNow: () => redrawStageNow,
  scheduleStageRedraw: () => scheduleStageRedraw,
  setUseWebGL: () => setUseWebGL,
  unobserveControllerVisibility: () => unobserveControllerVisibility
});
module.exports = __toCommonJS(stdin_exports);
var import_options = require("../core/options.cjs");
var import_dom = require("../core/dom.cjs");
var import_isolated = require("../canvas2d/isolated.cjs");
var import_state = require("./state.cjs");
var import_layers = require("./layers.cjs");
var import_proxies = require("./proxies.cjs");
var import_compositor = require("./compositor.cjs");
var import_clustering = require("./clustering.cjs");
function setUseWebGL() {
  scheduleStageRedraw();
}
function ensureViewportObserver() {
  if (import_state.stageState.viewportObserver || typeof IntersectionObserver === "undefined") {
    return import_state.stageState.viewportObserver;
  }
  import_state.stageState.viewportObserver = new IntersectionObserver(
    (entries) => {
      let becameVisible = false;
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const target = entry.target;
        const ctrl = target && target._lgController;
        if (!ctrl) continue;
        const wasVisible = ctrl._inViewport !== false;
        ctrl._inViewport = entry.isIntersecting;
        if (entry.isIntersecting && !wasVisible) {
          ctrl.invalidateRect();
          becameVisible = true;
        }
      }
      if (becameVisible) {
        import_state.stageState.domCacheDirty = true;
        import_state.stageState.stageDirty = true;
        scheduleStageRedraw(true);
      }
    },
    { rootMargin: "450px" }
  );
  return import_state.stageState.viewportObserver;
}
function observeControllerVisibility(ctrl) {
  if (!ctrl || !ctrl.element) return;
  const obs = ensureViewportObserver();
  if (obs) {
    obs.observe(ctrl.element);
  } else {
    ctrl._inViewport = true;
  }
}
function unobserveControllerVisibility(ctrl) {
  if (!ctrl || !ctrl.element || !import_state.stageState.viewportObserver) return;
  import_state.stageState.viewportObserver.unobserve(ctrl.element);
}
function renderAllActiveLenses() {
  import_state.stageState.rafScheduled = false;
  if (typeof document === "undefined" || import_state.stageState.controllerRegistry.size === 0) {
    for (const layer of import_state.stageState.zLayers.values()) {
      if (layer.canvas.style.visibility !== "hidden") {
        layer.canvas.style.visibility = "hidden";
      }
    }
    return;
  }
  const curScrollX = window.scrollX || 0;
  const curScrollY = window.scrollY || 0;
  if (curScrollX !== import_state.stageState.lastRenderScrollX || curScrollY !== import_state.stageState.lastRenderScrollY) {
    if (curScrollX !== import_state.stageState.lastRenderScrollX) import_state.stageState.domCacheDirty = true;
    import_state.stageState.lastRenderScrollX = curScrollX;
    import_state.stageState.lastRenderScrollY = curScrollY;
    for (const ctrl of import_state.stageState.controllerRegistry) ctrl.invalidateRect();
    import_state.stageState.stageDirty = true;
  }
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  const isScrolling = now - import_state.stageState.lastScrollEventTime < 150;
  const inAnimWindow = import_state.stageState.activeTransitionCount > 0 || now < import_state.stageState.animationWindowUntil;
  if (inAnimWindow) {
    if (!isScrolling) {
      import_state.stageState.domCacheDirty = true;
    }
    import_state.stageState.stageDirty = true;
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const visible = [];
  let maxFrosted = 0;
  let activeDpr = 0;
  for (const ctrl of import_state.stageState.controllerRegistry) {
    if (!ctrl._mounted || !ctrl.enabled || !ctrl.element) continue;
    let inActiveScroll = false;
    if (import_state.stageState.activeScrollContainers.size > 0) {
      if (ctrl._scrollContainer && import_state.stageState.activeScrollContainers.has(ctrl._scrollContainer)) {
        inActiveScroll = true;
      } else if (ctrl._inViewport === false) {
        for (const sc of import_state.stageState.activeScrollContainers.keys()) {
          if (sc.contains(ctrl.element)) {
            ctrl._scrollContainer = sc;
            inActiveScroll = true;
            break;
          }
        }
      }
    }
    if (ctrl._inViewport === false && !inActiveScroll) continue;
    const r = ctrl.getRect ? ctrl.getRect() : ctrl.element.getBoundingClientRect();
    if (!r || r.width <= 4 || r.height <= 4) continue;
    const margin = (ctrl.options.fusionDistance ?? import_options.DEFAULT_FUSION_DISTANCE) > 0 ? import_options.DEFAULT_FUSION_DISTANCE : 0;
    if (r.bottom < -margin || r.top > vh + margin || r.right < -margin || r.left > vw + margin) {
      continue;
    }
    const clipRect = (0, import_clustering.getClipRect)(ctrl);
    if (clipRect && (r.right <= clipRect.left || r.left >= clipRect.right || r.bottom <= clipRect.top || r.top >= clipRect.bottom)) {
      continue;
    }
    if (ctrl.options.frosted > maxFrosted) maxFrosted = ctrl.options.frosted;
    if (ctrl.options.dpr > 0 && activeDpr === 0) activeDpr = ctrl.options.dpr;
    if (inActiveScroll) ctrl._inViewport = true;
    visible.push({ ctrl, rect: r, clipRect });
  }
  if (visible.length === 0) {
    import_state.stageState.activeClusterBoxes = [];
    for (const layer of import_state.stageState.zLayers.values()) {
      if (layer.canvas.style.visibility !== "hidden") {
        layer.canvas.style.visibility = "hidden";
      }
    }
    (0, import_proxies.hideInactiveProxies)();
    return;
  }
  const dpr = (0, import_dom.getDevicePixelRatio)(activeDpr, maxFrosted);
  const bufW = Math.max(1, Math.round(vw * dpr));
  const bufH = Math.max(1, Math.round(vh * dpr));
  const { clusterGroups, isolated } = (0, import_clustering.groupVisibleControllers)(visible);
  (0, import_layers.ensureStageBuffers)(activeDpr);
  let minLensY = vh;
  let maxLensY = 0;
  for (let i = 0; i < visible.length; i++) {
    const r = visible[i].rect;
    if (r.top < minLensY) minLensY = r.top;
    if (r.bottom > maxLensY) maxLensY = r.bottom;
  }
  const scanMinY = Math.max(-40, Math.floor(minLensY - 40));
  const scanMaxY = Math.min(vh + 40, Math.ceil(maxLensY + 40));
  for (let i = 0; i < visible.length; i++) {
    const item = visible[i];
    const ctrlAny = item.ctrl;
    ctrlAny._fused = true;
    if (ctrlAny._canvas && ctrlAny._canvas.style.visibility !== "hidden") {
      ctrlAny._canvas.style.visibility = "hidden";
    }
    if (ctrlAny._ctx && ctrlAny._canvas) {
      ctrlAny._ctx.clearRect(0, 0, ctrlAny._canvas.width, ctrlAny._canvas.height);
    }
    if (item.ctrl.element && item.ctrl.element.style.boxShadow !== "none") {
      item.ctrl.element.style.boxShadow = "none";
    }
  }
  const { clustersByZ, nextClusterBoxes, nextDomCaptureBoxes, maxDomPad } = (0, import_clustering.buildClustersByZ)(
    clusterGroups,
    dpr,
    bufW,
    bufH
  );
  if (import_state.stageState.activeClusterBoxes.length > 0 && nextClusterBoxes.length > 0) {
    for (let ni = 0; ni < nextClusterBoxes.length; ni++) {
      const nb = nextClusterBoxes[ni];
      let covered = false;
      for (let oi = 0; oi < import_state.stageState.activeClusterBoxes.length; oi++) {
        const ob = import_state.stageState.activeClusterBoxes[oi];
        if (nb.left >= ob.left - 1 && nb.right <= ob.right + 1 && nb.top >= ob.top - 1 && nb.bottom <= ob.bottom + 1) {
          covered = true;
          break;
        }
      }
      if (!covered) {
        import_state.stageState.stageDirty = true;
        break;
      }
    }
  }
  import_state.stageState.activeClusterBoxes = nextClusterBoxes;
  let anyMissingTex = false;
  for (const zIndex of clustersByZ.keys()) {
    const layer = import_state.stageState.zLayers.get(zIndex);
    if (!layer || !layer.renderer || !layer.renderer.hasSourceTex) {
      anyMissingTex = true;
      break;
    }
  }
  if (import_state.stageState.activeDomPadY !== maxDomPad) {
    import_state.stageState.activeDomPadY = maxDomPad;
    import_state.stageState.domCacheDirty = true;
    import_state.stageState.stageDirty = true;
  }
  let activeSourceCanvas = import_state.stageState.stageCanvas;
  const needsCapture = import_state.stageState.stageDirty || !import_state.stageState.stageCanvas || !import_state.stageState.stageCtx || anyMissingTex;
  if (needsCapture) {
    activeSourceCanvas = (0, import_compositor.captureViewportStage)(activeDpr, scanMinY, scanMaxY, nextDomCaptureBoxes, maxFrosted, maxDomPad) || import_state.stageState.stageCanvas;
    import_state.stageState.stageDirty = false;
  } else if (!import_state.stageState.domCacheHasContent && !import_state.stageState.domBelowHasContent && (0, import_compositor.isFullViewportCanvas)(import_state.stageState.cachedUserBgCanvas, vw, vh)) {
    activeSourceCanvas = import_state.stageState.cachedUserBgCanvas;
  }
  const sortedZEntries = [...clustersByZ.entries()].sort((a, b) => a[0] - b[0]);
  const activeProxyCtrls = /* @__PURE__ */ new Set();
  const activeSelfProxyCtrls = /* @__PURE__ */ new Set();
  for (const [zIndex, layer] of import_state.stageState.zLayers.entries()) {
    const zClusters = clustersByZ.get(zIndex);
    const hasFixed = zClusters && zClusters.some((c) => !c._useParentProxy);
    if (!hasFixed && layer.canvas.style.visibility !== "hidden") {
      layer.canvas.style.visibility = "hidden";
    }
  }
  let webglFallbackNeeded = false;
  const renderedLowerItems = [];
  for (let zi = 0; zi < sortedZEntries.length; zi++) {
    const [zIndex, zClusters] = sortedZEntries[zi];
    let layerSourceCanvas = activeSourceCanvas;
    let layerSourceDirty = needsCapture;
    if (activeSourceCanvas && renderedLowerItems.length > 0) {
      const layered = (0, import_compositor.composeLayeredStageCanvas)(
        activeSourceCanvas,
        renderedLowerItems,
        zClusters,
        dpr,
        vw,
        vh,
        bufW,
        bufH,
        scanMinY,
        scanMaxY
      );
      if (layered) {
        layerSourceCanvas = layered;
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
      const layer = (0, import_layers.ensureZLayer)(zIndex, bufW, bufH);
      if (!layer || !layer.renderer) {
        webglFallbackNeeded = true;
      } else {
        if (layer.canvas.style.visibility !== "visible") {
          layer.canvas.style.visibility = "visible";
        }
        if (layer.canvas.style.transform) {
          layer.canvas.style.transform = "";
        }
        layer._anchors = fixedClusters.map((c) => ({
          ctrl: c._anchorCtrl,
          left: c._anchorLeft,
          top: c._anchorTop
        }));
        const primaryOpts = fixedClusters[0].options;
        let layerMaxFrosted = 0;
        for (let fi = 0; fi < fixedClusters.length; fi++) {
          const f = fixedClusters[fi].options && fixedClusters[fi].options.frosted || 0;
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
      const offscreen = (0, import_proxies.ensureOffscreenParentLayer)(bufW, bufH);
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
              frosted: c.options && c.options.frosted || 0
            },
            dpr,
            sourceCanvasDirty: i === 0 ? layerSourceDirty : false
          });
          const proxy = c._useSelfProxy && c._elemRect ? (0, import_proxies.ensureSelfProxy)(
            c._ctrls[0],
            c._elemRect,
            c._boxLeft,
            c._boxTop,
            c._boxRight,
            c._boxBottom,
            dpr
          ) : (0, import_proxies.ensureParentProxy)(
            c._ctrls,
            c._boxLeft,
            c._boxTop,
            c._boxRight,
            c._boxBottom,
            dpr
          );
          (0, import_proxies.blitClusterToProxy)(proxy, c, offscreen.canvas, bufW, bufH, dpr, renderedLowerItems, zIndex);
        }
      }
    }
  }
  (0, import_proxies.hideInactiveProxies)(activeProxyCtrls, activeSelfProxyCtrls);
  if (webglFallbackNeeded) {
    if (import_state.stageState.stageCtx && activeSourceCanvas && activeSourceCanvas !== import_state.stageState.stageCanvas) {
      import_state.stageState.stageCtx.clearRect(0, 0, bufW, bufH);
      import_state.stageState.stageCtx.drawImage(activeSourceCanvas, 0, 0, bufW, bufH);
    }
    for (let i = 0; i < isolated.length; i++) {
      const { ctrl, rect } = isolated[i];
      const ctrlAny = ctrl;
      if (ctrlAny._ensureFallbackCanvas && ctrlAny._ensureFallbackCanvas()) {
        if (ctrlAny._canvas) ctrlAny._canvas.style.visibility = "visible";
        (0, import_isolated.renderIsolatedController)(ctrl, rect, {
          stageCtx: import_state.stageState.stageCtx,
          blurCtx: import_state.stageState.stageCtx
        });
      }
    }
  }
  if (inAnimWindow) {
    scheduleStageRedraw(true);
  }
}
function scheduleStageRedraw(dirty = false) {
  if (dirty) import_state.stageState.stageDirty = true;
  if (typeof window === "undefined") return;
  if (import_state.stageState.rafScheduled) return;
  import_state.stageState.rafScheduled = true;
  import_state.stageState.rafId = window.requestAnimationFrame(renderAllActiveLenses);
}
function redrawStageNow(dirty = false) {
  if (dirty) import_state.stageState.stageDirty = true;
  if (typeof window === "undefined") return;
  if (import_state.stageState.rafScheduled) {
    window.cancelAnimationFrame(import_state.stageState.rafId);
    import_state.stageState.rafScheduled = false;
  }
  renderAllActiveLenses();
}
function isNearActiveCluster(target) {
  const el = target;
  if (!el || typeof el.getBoundingClientRect !== "function") return false;
  if (import_state.stageState.activeClusterBoxes.length === 0) return false;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < import_state.stageState.activeClusterBoxes.length; i++) {
    const b = import_state.stageState.activeClusterBoxes[i];
    if (!(r.right < b.left || r.left > b.right || r.bottom < b.top || r.top > b.bottom)) {
      return true;
    }
  }
  return false;
}
function triggerAnimationWindow(durationMs = 400) {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  import_state.stageState.animationWindowUntil = Math.max(import_state.stageState.animationWindowUntil, now + durationMs);
  if (now - import_state.stageState.lastScrollEventTime >= 150) {
    import_state.stageState.domCacheDirty = true;
  }
  import_state.stageState.stageDirty = true;
  scheduleStageRedraw(true);
}
function attachGlobalStageListeners() {
  if (import_state.stageState.listenersAttached || typeof window === "undefined") return;
  import_state.stageState.listenersAttached = true;
  import_state.stageState.stageDirty = true;
  import_state.stageState.domCacheDirty = true;
  scheduleStageRedraw(true);
  if (document.readyState !== "complete") {
    const onFullLoad = () => {
      import_state.stageState.cachedBodyBg = "";
      import_state.stageState.domCacheDirty = true;
      import_state.stageState.stageDirty = true;
      scheduleStageRedraw(true);
    };
    window.addEventListener("DOMContentLoaded", onFullLoad, { once: true });
    window.addEventListener("load", onFullLoad, { once: true });
  }
  let scrollRestTimer = null;
  const onScroll = (e) => {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    import_state.stageState.lastScrollEventTime = now;
    const target = e && e.target;
    const isWindowScroll = !target || target === document || target === window || target === document.documentElement;
    if (!isWindowScroll && target.nodeType === 1) {
      import_state.stageState.activeScrollContainers.set(target, now + 180);
      import_state.stageState.domCacheDirty = true;
    } else {
      const curX = window.scrollX || 0;
      const curY = window.scrollY || 0;
      if (curX === import_state.stageState.lastRenderScrollX && curY === import_state.stageState.lastRenderScrollY) {
        return;
      }
      if (Math.abs(curY - import_state.stageState.domCacheScrollY) > Math.max(0, import_state.stageState.activeDomPadY - 40)) {
        import_state.stageState.domCacheDirty = true;
      }
    }
    for (const ctrl of import_state.stageState.controllerRegistry) ctrl.invalidateRect();
    import_state.stageState.stageDirty = true;
    scheduleStageRedraw(true);
    if (scrollRestTimer) clearTimeout(scrollRestTimer);
    scrollRestTimer = setTimeout(() => {
      const restNow = typeof performance !== "undefined" ? performance.now() : Date.now();
      const hadInner = import_state.stageState.activeScrollContainers.size > 0;
      for (const [el, until] of import_state.stageState.activeScrollContainers.entries()) {
        if (until <= restNow) import_state.stageState.activeScrollContainers.delete(el);
      }
      for (const ctrl of import_state.stageState.controllerRegistry) ctrl.invalidateRect();
      if (hadInner) import_state.stageState.domCacheDirty = true;
      import_state.stageState.stageDirty = true;
      scheduleStageRedraw(true);
    }, 120);
  };
  const onResize = () => {
    for (const ctrl of import_state.stageState.controllerRegistry) {
      ctrl.invalidateRect();
      ctrl._clipAncestors = null;
    }
    import_state.stageState.cachedBodyBg = "";
    import_state.stageState.domCacheDirty = true;
    import_state.stageState.stageDirty = true;
    scheduleStageRedraw(true);
  };
  window.addEventListener("scroll", onScroll, { passive: true, capture: true });
  window.addEventListener("resize", onResize, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", onResize, { passive: true });
  }
  const onAnimStart = (e) => {
    if (import_state.stageState.controllerRegistry.size > 0 && isNearActiveCluster(e.target)) {
      import_state.stageState.activeTransitionCount++;
      triggerAnimationWindow(450);
    }
  };
  const onAnimEnd = (e) => {
    if (import_state.stageState.activeTransitionCount > 0) {
      import_state.stageState.activeTransitionCount = Math.max(0, import_state.stageState.activeTransitionCount - 1);
    }
    if (import_state.stageState.controllerRegistry.size > 0 && isNearActiveCluster(e.target)) {
      triggerAnimationWindow(120);
    }
  };
  document.addEventListener("transitionstart", onAnimStart, { passive: true });
  document.addEventListener("transitionend", onAnimEnd, { passive: true });
  document.addEventListener("transitioncancel", onAnimEnd, { passive: true });
  document.addEventListener("animationstart", onAnimStart, { passive: true });
  document.addEventListener("animationend", onAnimEnd, { passive: true });
  let lastAmbientTime = 0;
  const ambientInterval = (0, import_dom.isMobileDevice)() ? 33 : 0;
  const ambientTick = (timestamp) => {
    if (import_state.stageState.controllerRegistry.size > 0 && (0, import_dom.hasLiveBackgroundCanvas)()) {
      let anyVisible = false;
      for (const ctrl of import_state.stageState.controllerRegistry) {
        if (ctrl._mounted && ctrl.enabled) {
          anyVisible = true;
          break;
        }
      }
      if (anyVisible && (ambientInterval === 0 || timestamp - lastAmbientTime >= ambientInterval)) {
        lastAmbientTime = timestamp;
        import_state.stageState.stageDirty = true;
        scheduleStageRedraw(true);
      }
    }
    window.requestAnimationFrame(ambientTick);
  };
  window.requestAnimationFrame(ambientTick);
}
