/**
 * Stage Orchestrator: Rendering Loop, Visibility Observer, and Global Event Listeners
 */

import { DEFAULT_FUSION_DISTANCE } from '../core/options';
import { getDevicePixelRatio, hasLiveBackgroundCanvas, isMobileDevice } from '../core/dom';
import type { LiquidGlassControllerLike, RenderCluster } from '../core/types';
import { renderIsolatedController } from '../canvas2d/isolated';
import { stageState } from './state';
import { ensureStageBuffers, ensureZLayer } from './layers';
import {
  blitClusterToProxy,
  ensureOffscreenParentLayer,
  ensureParentProxy,
  ensureSelfProxy,
  hideInactiveProxies,
  type RenderedLowerItem
} from './proxies';
import { captureViewportStage, composeLayeredStageCanvas, isFullViewportCanvas } from './compositor';
import {
  buildClustersByZ,
  getClipRect,
  groupVisibleControllers,
  type VisibleControllerItem
} from './clustering';

export function setUseWebGL(): void {
  scheduleStageRedraw();
}

function ensureViewportObserver(): IntersectionObserver | null {
  if (stageState.viewportObserver || typeof IntersectionObserver === 'undefined') {
    return stageState.viewportObserver;
  }
  stageState.viewportObserver = new IntersectionObserver(
    (entries) => {
      let becameVisible = false;
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const target = entry.target as HTMLElement & { _lgController?: LiquidGlassControllerLike };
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
        stageState.domCacheDirty = true;
        stageState.stageDirty = true;
        scheduleStageRedraw(true);
      }
    },
    { rootMargin: '450px' }
  );
  return stageState.viewportObserver;
}

export function observeControllerVisibility(ctrl: LiquidGlassControllerLike): void {
  if (!ctrl || !ctrl.element) return;
  const obs = ensureViewportObserver();
  if (obs) {
    obs.observe(ctrl.element);
  } else {
    ctrl._inViewport = true;
  }
}

export function unobserveControllerVisibility(ctrl: LiquidGlassControllerLike): void {
  if (!ctrl || !ctrl.element || !stageState.viewportObserver) return;
  stageState.viewportObserver.unobserve(ctrl.element);
}

function renderAllActiveLenses(): void {
  stageState.rafScheduled = false;
  if (typeof document === 'undefined' || stageState.controllerRegistry.size === 0) {
    for (const layer of stageState.zLayers.values()) {
      if (layer.canvas.style.visibility !== 'hidden') {
        layer.canvas.style.visibility = 'hidden';
      }
    }
    return;
  }

  const curScrollX = window.scrollX || 0;
  const curScrollY = window.scrollY || 0;
  if (curScrollX !== stageState.lastRenderScrollX || curScrollY !== stageState.lastRenderScrollY) {
    if (curScrollX !== stageState.lastRenderScrollX) stageState.domCacheDirty = true;
    stageState.lastRenderScrollX = curScrollX;
    stageState.lastRenderScrollY = curScrollY;
    for (const ctrl of stageState.controllerRegistry) ctrl.invalidateRect();
    stageState.stageDirty = true;
  }

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const isScrolling = now - stageState.lastScrollEventTime < 150;
  const inAnimWindow =
    stageState.activeTransitionCount > 0 || now < stageState.animationWindowUntil;
  if (inAnimWindow) {
    if (!isScrolling) {
      stageState.domCacheDirty = true;
    }
    stageState.stageDirty = true;
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const visible: VisibleControllerItem[] = [];
  let maxFrosted = 0;
  let activeDpr = 0;

  for (const ctrl of stageState.controllerRegistry) {
    if (!ctrl._mounted || !ctrl.enabled || !ctrl.element) continue;

    let inActiveScroll = false;
    if (stageState.activeScrollContainers.size > 0) {
      if (ctrl._scrollContainer && stageState.activeScrollContainers.has(ctrl._scrollContainer)) {
        inActiveScroll = true;
      } else if (ctrl._inViewport === false) {
        for (const sc of stageState.activeScrollContainers.keys()) {
          if (sc.contains(ctrl.element)) {
            ctrl._scrollContainer = sc;
            inActiveScroll = true;
            break;
          }
        }
      }
    }
    if (ctrl._inViewport === false && !inActiveScroll) continue;

    const r = (ctrl as any).getRect ? (ctrl as any).getRect() : ctrl.element.getBoundingClientRect();
    if (!r || r.width <= 4 || r.height <= 4) continue;
    const margin =
      (ctrl.options.fusionDistance ?? DEFAULT_FUSION_DISTANCE) > 0 ? DEFAULT_FUSION_DISTANCE : 0;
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

    if (ctrl.options.frosted > maxFrosted) maxFrosted = ctrl.options.frosted;
    if (ctrl.options.dpr > 0 && activeDpr === 0) activeDpr = ctrl.options.dpr;
    if (inActiveScroll) ctrl._inViewport = true;

    visible.push({ ctrl, rect: r, clipRect });
  }

  if (visible.length === 0) {
    stageState.activeClusterBoxes = [];
    for (const layer of stageState.zLayers.values()) {
      if (layer.canvas.style.visibility !== 'hidden') {
        layer.canvas.style.visibility = 'hidden';
      }
    }
    hideInactiveProxies();
    return;
  }

  const dpr = getDevicePixelRatio(activeDpr, maxFrosted);
  const bufW = Math.max(1, Math.round(vw * dpr));
  const bufH = Math.max(1, Math.round(vh * dpr));

  const { clusterGroups, isolated } = groupVisibleControllers(visible);
  ensureStageBuffers(activeDpr);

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
    const ctrlAny = item.ctrl as any;
    ctrlAny._fused = true;
    if (ctrlAny._canvas && ctrlAny._canvas.style.visibility !== 'hidden') {
      ctrlAny._canvas.style.visibility = 'hidden';
    }
    if (ctrlAny._ctx && ctrlAny._canvas) {
      ctrlAny._ctx.clearRect(0, 0, ctrlAny._canvas.width, ctrlAny._canvas.height);
    }
    if (item.ctrl.element && item.ctrl.element.style.boxShadow !== 'none') {
      item.ctrl.element.style.boxShadow = 'none';
    }
  }

  const { clustersByZ, nextClusterBoxes, nextDomCaptureBoxes, maxDomPad } = buildClustersByZ(
    clusterGroups,
    dpr,
    bufW,
    bufH
  );

  if (stageState.activeClusterBoxes.length > 0 && nextClusterBoxes.length > 0) {
    for (let ni = 0; ni < nextClusterBoxes.length; ni++) {
      const nb = nextClusterBoxes[ni];
      let covered = false;
      for (let oi = 0; oi < stageState.activeClusterBoxes.length; oi++) {
        const ob = stageState.activeClusterBoxes[oi];
        if (
          nb.left >= ob.left - 1 &&
          nb.right <= ob.right + 1 &&
          nb.top >= ob.top - 1 &&
          nb.bottom <= ob.bottom + 1
        ) {
          covered = true;
          break;
        }
      }
      if (!covered) {
        stageState.stageDirty = true;
        break;
      }
    }
  }

  stageState.activeClusterBoxes = nextClusterBoxes;

  let anyMissingTex = false;
  for (const zIndex of clustersByZ.keys()) {
    const layer = stageState.zLayers.get(zIndex);
    if (!layer || !layer.renderer || !layer.renderer.hasSourceTex) {
      anyMissingTex = true;
      break;
    }
  }

  if (stageState.activeDomPadY !== maxDomPad) {
    stageState.activeDomPadY = maxDomPad;
    stageState.domCacheDirty = true;
    stageState.stageDirty = true;
  }

  let activeSourceCanvas = stageState.stageCanvas;
  const needsCapture =
    stageState.stageDirty || !stageState.stageCanvas || !stageState.stageCtx || anyMissingTex;
  if (needsCapture) {
    activeSourceCanvas =
      captureViewportStage(activeDpr, scanMinY, scanMaxY, nextDomCaptureBoxes, maxFrosted, maxDomPad) ||
      stageState.stageCanvas;
    stageState.stageDirty = false;
  } else if (
    !stageState.domCacheHasContent &&
    !stageState.domBelowHasContent &&
    isFullViewportCanvas(stageState.cachedUserBgCanvas, vw, vh)
  ) {
    activeSourceCanvas = stageState.cachedUserBgCanvas;
  }

  const sortedZEntries = [...clustersByZ.entries()].sort((a, b) => a[0] - b[0]);
  const activeProxyCtrls = new Set<LiquidGlassControllerLike>();
  const activeSelfProxyCtrls = new Set<LiquidGlassControllerLike>();

  for (const [zIndex, layer] of stageState.zLayers.entries()) {
    const zClusters = clustersByZ.get(zIndex);
    const hasFixed = zClusters && zClusters.some((c) => !c._useParentProxy);
    if (!hasFixed && layer.canvas.style.visibility !== 'hidden') {
      layer.canvas.style.visibility = 'hidden';
    }
  }

  let webglFallbackNeeded = false;
  const renderedLowerItems: RenderedLowerItem[] = [];

  for (let zi = 0; zi < sortedZEntries.length; zi++) {
    const [zIndex, zClusters] = sortedZEntries[zi];

    let layerSourceCanvas = activeSourceCanvas;
    let layerSourceDirty = needsCapture;
    if (activeSourceCanvas && renderedLowerItems.length > 0) {
      const layered = composeLayeredStageCanvas(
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

    const fixedClusters: RenderCluster[] = [];
    const parentClusters: RenderCluster[] = [];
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
      if (!layer || !layer.renderer) {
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

          const proxy =
            c._useSelfProxy && c._elemRect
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

  hideInactiveProxies(activeProxyCtrls, activeSelfProxyCtrls);

  if (webglFallbackNeeded) {
    if (stageState.stageCtx && activeSourceCanvas && activeSourceCanvas !== stageState.stageCanvas) {
      stageState.stageCtx.clearRect(0, 0, bufW, bufH);
      stageState.stageCtx.drawImage(activeSourceCanvas, 0, 0, bufW, bufH);
    }
    for (let i = 0; i < isolated.length; i++) {
      const { ctrl, rect } = isolated[i];
      const ctrlAny = ctrl as any;
      if (ctrlAny._ensureFallbackCanvas && ctrlAny._ensureFallbackCanvas()) {
        if (ctrlAny._canvas) ctrlAny._canvas.style.visibility = 'visible';
        renderIsolatedController(ctrl, rect, {
          stageCtx: stageState.stageCtx,
          blurCtx: stageState.stageCtx
        });
      }
    }
  }

  if (inAnimWindow) {
    scheduleStageRedraw(true);
  }
}

export function scheduleStageRedraw(dirty = false): void {
  if (dirty) stageState.stageDirty = true;
  if (typeof window === 'undefined') return;
  if (stageState.rafScheduled) return;
  stageState.rafScheduled = true;
  stageState.rafId = window.requestAnimationFrame(renderAllActiveLenses);
}

export function redrawStageNow(dirty = false): void {
  if (dirty) stageState.stageDirty = true;
  if (typeof window === 'undefined') return;
  if (stageState.rafScheduled) {
    window.cancelAnimationFrame(stageState.rafId);
    stageState.rafScheduled = false;
  }
  renderAllActiveLenses();
}

function isNearActiveCluster(target: EventTarget | null): boolean {
  const el = target as Element | null;
  if (!el || typeof el.getBoundingClientRect !== 'function') return false;
  if (stageState.activeClusterBoxes.length === 0) return false;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < stageState.activeClusterBoxes.length; i++) {
    const b = stageState.activeClusterBoxes[i];
    if (!(r.right < b.left || r.left > b.right || r.bottom < b.top || r.top > b.bottom)) {
      return true;
    }
  }
  return false;
}

function triggerAnimationWindow(durationMs = 400): void {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  stageState.animationWindowUntil = Math.max(stageState.animationWindowUntil, now + durationMs);
  if (now - stageState.lastScrollEventTime >= 150) {
    stageState.domCacheDirty = true;
  }
  stageState.stageDirty = true;
  scheduleStageRedraw(true);
}

export function attachGlobalStageListeners(): void {
  if (stageState.listenersAttached || typeof window === 'undefined') return;
  stageState.listenersAttached = true;

  stageState.stageDirty = true;
  stageState.domCacheDirty = true;
  scheduleStageRedraw(true);

  if (document.readyState !== 'complete') {
    const onFullLoad = () => {
      stageState.cachedBodyBg = '';
      stageState.domCacheDirty = true;
      stageState.stageDirty = true;
      scheduleStageRedraw(true);
    };
    window.addEventListener('DOMContentLoaded', onFullLoad, { once: true });
    window.addEventListener('load', onFullLoad, { once: true });
  }

  let scrollRestTimer: ReturnType<typeof setTimeout> | null = null;
  const onScroll = (e: Event) => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    stageState.lastScrollEventTime = now;
    const target = e && (e.target as HTMLElement | Document | Window | null);
    const isWindowScroll =
      !target ||
      target === document ||
      target === window ||
      target === document.documentElement;

    if (!isWindowScroll && (target as HTMLElement).nodeType === 1) {
      stageState.activeScrollContainers.set(target as HTMLElement, now + 180);
      stageState.domCacheDirty = true;
    } else {
      const curX = window.scrollX || 0;
      const curY = window.scrollY || 0;
      if (curX === stageState.lastRenderScrollX && curY === stageState.lastRenderScrollY) {
        return;
      }
      if (Math.abs(curY - stageState.domCacheScrollY) > Math.max(0, stageState.activeDomPadY - 40)) {
        stageState.domCacheDirty = true;
      }
    }

    for (const ctrl of stageState.controllerRegistry) ctrl.invalidateRect();
    stageState.stageDirty = true;
    scheduleStageRedraw(true);

    if (scrollRestTimer) clearTimeout(scrollRestTimer);
    scrollRestTimer = setTimeout(() => {
      const restNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const hadInner = stageState.activeScrollContainers.size > 0;
      for (const [el, until] of stageState.activeScrollContainers.entries()) {
        if (until <= restNow) stageState.activeScrollContainers.delete(el);
      }
      for (const ctrl of stageState.controllerRegistry) ctrl.invalidateRect();
      if (hadInner) stageState.domCacheDirty = true;
      stageState.stageDirty = true;
      scheduleStageRedraw(true);
    }, 120);
  };

  const onResize = () => {
    for (const ctrl of stageState.controllerRegistry) {
      ctrl.invalidateRect();
      ctrl._clipAncestors = null;
    }
    stageState.cachedBodyBg = '';
    stageState.domCacheDirty = true;
    stageState.stageDirty = true;
    scheduleStageRedraw(true);
  };

  window.addEventListener('scroll', onScroll, { passive: true, capture: true });
  window.addEventListener('resize', onResize, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', onResize, { passive: true });
  }

  const onAnimStart = (e: Event) => {
    if (stageState.controllerRegistry.size > 0 && isNearActiveCluster(e.target)) {
      stageState.activeTransitionCount++;
      triggerAnimationWindow(450);
    }
  };
  const onAnimEnd = (e: Event) => {
    if (stageState.activeTransitionCount > 0) {
      stageState.activeTransitionCount = Math.max(0, stageState.activeTransitionCount - 1);
    }
    if (stageState.controllerRegistry.size > 0 && isNearActiveCluster(e.target)) {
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
  const ambientTick = (timestamp: number) => {
    if (stageState.controllerRegistry.size > 0 && hasLiveBackgroundCanvas()) {
      let anyVisible = false;
      for (const ctrl of stageState.controllerRegistry) {
        if (ctrl._mounted && ctrl.enabled) {
          anyVisible = true;
          break;
        }
      }
      if (anyVisible && (ambientInterval === 0 || timestamp - lastAmbientTime >= ambientInterval)) {
        lastAmbientTime = timestamp;
        stageState.stageDirty = true;
        scheduleStageRedraw(true);
      }
    }
    window.requestAnimationFrame(ambientTick);
  };
  window.requestAnimationFrame(ambientTick);
}
