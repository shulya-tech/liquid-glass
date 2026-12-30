/**
 * Stage Buffers, Fixed WebGL z-Layers, and Body Background Helpers
 */

import { getDevicePixelRatio } from '../core/dom';
import { WebGLGlassRenderer } from '../webgl/renderer';
import { stageState, type ZLayerEntry } from './state';

export function getBodyBg(): string {
  if (stageState.cachedBodyBg) return stageState.cachedBodyBgClean;
  const isTransparent = (col: string) =>
    !col || col === 'transparent' || col === 'rgba(0, 0, 0, 0)';
  const bodyBg = window.getComputedStyle(document.body).backgroundColor;
  if (!isTransparent(bodyBg)) {
    stageState.cachedBodyBg = bodyBg;
    stageState.cachedBodyBgClean = bodyBg;
    return stageState.cachedBodyBgClean;
  }
  const htmlBg = window.getComputedStyle(document.documentElement).backgroundColor;
  stageState.cachedBodyBg = isTransparent(htmlBg) ? 'transparent' : htmlBg;
  stageState.cachedBodyBgClean = stageState.cachedBodyBg;
  return stageState.cachedBodyBgClean;
}

export function ensureStageBuffers(
  customDpr = 0,
  frosted = 0,
  domPadY = stageState.activeDomPadY
): boolean {
  if (typeof document === 'undefined') return false;
  const dpr = getDevicePixelRatio(customDpr, frosted);
  const docEl = document.documentElement;
  const vw = window.innerWidth || (docEl ? docEl.clientWidth : 1024);
  const vh = window.innerHeight || (docEl ? docEl.clientHeight : 768);
  const bufW = Math.max(1, Math.round(vw * dpr));
  const bufH = Math.max(1, Math.round(vh * dpr));
  const cacheH = Math.max(1, Math.round((vh + domPadY * 2) * dpr));

  if (!stageState.stageCanvas) {
    stageState.stageCanvas = document.createElement('canvas');
    stageState.stageCtx = stageState.stageCanvas.getContext('2d', { alpha: true });
    stageState.domCacheCanvas = document.createElement('canvas');
    stageState.domCacheCtx = stageState.domCacheCanvas.getContext('2d', { alpha: true });
    stageState.domBelowCanvas = document.createElement('canvas');
    stageState.domBelowCtx = stageState.domBelowCanvas.getContext('2d', { alpha: true });
  }

  if (stageState.stageCanvas.width !== bufW || stageState.stageCanvas.height !== bufH) {
    stageState.stageCanvas.width = bufW;
    stageState.stageCanvas.height = bufH;
    stageState.stageDirty = true;
  }
  if (
    stageState.domCacheCanvas &&
    (stageState.domCacheCanvas.width !== bufW || stageState.domCacheCanvas.height !== cacheH)
  ) {
    stageState.domCacheCanvas.width = bufW;
    stageState.domCacheCanvas.height = cacheH;
    stageState.domCacheDirty = true;
  }
  if (
    stageState.domBelowCanvas &&
    (stageState.domBelowCanvas.width !== bufW || stageState.domBelowCanvas.height !== cacheH)
  ) {
    stageState.domBelowCanvas.width = bufW;
    stageState.domBelowCanvas.height = cacheH;
    stageState.domCacheDirty = true;
  }

  return true;
}

export function isWebGLActive(): boolean {
  for (const layer of stageState.zLayers.values()) {
    if (layer.renderer) return true;
  }
  return Boolean(stageState.offscreenParentLayer && stageState.offscreenParentLayer.renderer);
}

export function ensureZLayer(zIndex: number, bufW: number, bufH: number): ZLayerEntry | null {
  if (typeof document === 'undefined') return null;

  const docEl = document.documentElement;
  const vw = window.innerWidth || (docEl ? docEl.clientWidth : 1024);
  const vh = window.innerHeight || (docEl ? docEl.clientHeight : 768);
  const sysDpr = window.devicePixelRatio || 1;
  const w = bufW || Math.max(1, Math.round(vw * sysDpr));
  const h = bufH || Math.max(1, Math.round(vh * sysDpr));

  let layer = stageState.zLayers.get(zIndex);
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
    document.body.appendChild(canvas);

    let renderer: WebGLGlassRenderer | null = null;
    try {
      renderer = new WebGLGlassRenderer(canvas, { desynchronized: false });
    } catch {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return null;
    }

    layer = { canvas, renderer };
    stageState.zLayers.set(zIndex, layer);
  }

  if (!layer.renderer) return null;

  if (layer.canvas.width !== w || layer.canvas.height !== h) {
    layer.canvas.width = w;
    layer.canvas.height = h;
  }
  const cssW = `${vw}px`;
  const cssH = `${vh}px`;
  if (layer.canvas.style.width !== cssW) layer.canvas.style.width = cssW;
  if (layer.canvas.style.height !== cssH) layer.canvas.style.height = cssH;

  return layer;
}
