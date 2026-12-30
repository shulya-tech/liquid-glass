/**
 * Scroll-Container Parent Proxies & iOS Self Proxies
 */

import { WebGLGlassRenderer } from '../webgl/renderer';
import type { LiquidGlassControllerLike, RectBounds, RenderCluster } from '../core/types';
import { stageState, type OffscreenLayerEntry, type ProxyEntry } from './state';

export interface RenderedLowerItem {
  canvas: HTMLCanvasElement;
  isProxy: boolean;
  boxLeft: number;
  boxTop: number;
  boxRight: number;
  boxBottom: number;
  elemLeft: number;
  elemTop: number;
  elemRight: number;
  elemBottom: number;
  zIndex: number;
  ctrls: LiquidGlassControllerLike[];
}

export function cleanupControllerProxies(ctrl: LiquidGlassControllerLike): void {
  const p = stageState.parentProxies.get(ctrl);
  if (p) {
    if (p.canvas && p.canvas.parentNode) p.canvas.parentNode.removeChild(p.canvas);
    stageState.parentProxies.delete(ctrl);
  }
  const s = stageState.selfProxies.get(ctrl);
  if (s) {
    if (s.canvas && s.canvas.parentNode) s.canvas.parentNode.removeChild(s.canvas);
    stageState.selfProxies.delete(ctrl);
  }
}

export function blitClusterToProxy(
  proxy: ProxyEntry | null,
  c: RenderCluster,
  sourceCanvas: HTMLCanvasElement,
  bufW: number,
  bufH: number,
  dpr: number,
  renderedLowerItems: RenderedLowerItem[],
  zIndex = 0
): void {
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

export function ensureSelfProxy(
  ctrl: LiquidGlassControllerLike,
  elemRect: RectBounds,
  boxLeft: number,
  boxTop: number,
  boxRight: number,
  boxBottom: number,
  dpr: number
): ProxyEntry | null {
  const el = ctrl && ctrl.element;
  if (!el) return null;
  let proxy = stageState.selfProxies.get(ctrl);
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
    stageState.selfProxies.set(ctrl, proxy);
  } else if (el.firstChild && proxy.canvas !== el.firstChild) {
    el.insertBefore(proxy.canvas, el.firstChild);
  }

  const localLeft = boxLeft - elemRect.left - el.clientLeft;
  const localTop = boxTop - elemRect.top - el.clientTop;
  const cssW = Math.max(1, boxRight - boxLeft);
  const cssH = Math.max(1, boxBottom - boxTop);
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

export function ensureOffscreenParentLayer(bufW: number, bufH: number): OffscreenLayerEntry | null {
  if (typeof document === 'undefined') return null;
  if (!stageState.offscreenParentLayer) {
    const canvas = document.createElement('canvas');
    canvas.width = bufW;
    canvas.height = bufH;
    let renderer: WebGLGlassRenderer;
    try {
      renderer = new WebGLGlassRenderer(canvas, { preserveDrawingBuffer: true, desynchronized: false });
    } catch {
      return null;
    }
    stageState.offscreenParentLayer = { canvas, renderer };
  }
  if (
    stageState.offscreenParentLayer.canvas.width !== bufW ||
    stageState.offscreenParentLayer.canvas.height !== bufH
  ) {
    stageState.offscreenParentLayer.canvas.width = bufW;
    stageState.offscreenParentLayer.canvas.height = bufH;
  }
  return stageState.offscreenParentLayer;
}

export function ensureParentProxy(
  clusterCtrls: LiquidGlassControllerLike[],
  boxLeft: number,
  boxTop: number,
  boxRight: number,
  boxBottom: number,
  dpr: number
): ProxyEntry | null {
  const firstCtrl = clusterCtrls[0];
  const firstEl = firstCtrl && firstCtrl.element;
  const parent = firstEl && firstEl.parentElement;
  if (!parent) return null;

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

  let proxy = stageState.parentProxies.get(firstCtrl);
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
    stageState.parentProxies.set(firstCtrl, proxy);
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

export function hideInactiveProxies(
  activeProxyCtrls?: Set<LiquidGlassControllerLike>,
  activeSelfProxyCtrls?: Set<LiquidGlassControllerLike>
): void {
  for (const [ctrl, proxy] of stageState.parentProxies.entries()) {
    if ((!activeProxyCtrls || !activeProxyCtrls.has(ctrl)) && proxy.canvas.style.visibility !== 'hidden') {
      proxy.canvas.style.visibility = 'hidden';
    }
  }
  for (const [ctrl, proxy] of stageState.selfProxies.entries()) {
    if ((!activeSelfProxyCtrls || !activeSelfProxyCtrls.has(ctrl)) && proxy.canvas.style.visibility !== 'hidden') {
      proxy.canvas.style.visibility = 'hidden';
    }
  }
}
