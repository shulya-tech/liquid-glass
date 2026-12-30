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
  ensureStageBuffers: () => ensureStageBuffers,
  ensureZLayer: () => ensureZLayer,
  getBodyBg: () => getBodyBg,
  isWebGLActive: () => isWebGLActive
});
module.exports = __toCommonJS(stdin_exports);
var import_dom = require("../core/dom.cjs");
var import_renderer = require("../webgl/renderer.cjs");
var import_state = require("./state.cjs");
function getBodyBg() {
  if (import_state.stageState.cachedBodyBg) return import_state.stageState.cachedBodyBgClean;
  const isTransparent = (col) => !col || col === "transparent" || col === "rgba(0, 0, 0, 0)";
  const bodyBg = window.getComputedStyle(document.body).backgroundColor;
  if (!isTransparent(bodyBg)) {
    import_state.stageState.cachedBodyBg = bodyBg;
    import_state.stageState.cachedBodyBgClean = bodyBg;
    return import_state.stageState.cachedBodyBgClean;
  }
  const htmlBg = window.getComputedStyle(document.documentElement).backgroundColor;
  import_state.stageState.cachedBodyBg = isTransparent(htmlBg) ? "transparent" : htmlBg;
  import_state.stageState.cachedBodyBgClean = import_state.stageState.cachedBodyBg;
  return import_state.stageState.cachedBodyBgClean;
}
function ensureStageBuffers(customDpr = 0, frosted = 0, domPadY = import_state.stageState.activeDomPadY) {
  if (typeof document === "undefined") return false;
  const dpr = (0, import_dom.getDevicePixelRatio)(customDpr, frosted);
  const docEl = document.documentElement;
  const vw = window.innerWidth || (docEl ? docEl.clientWidth : 1024);
  const vh = window.innerHeight || (docEl ? docEl.clientHeight : 768);
  const bufW = Math.max(1, Math.round(vw * dpr));
  const bufH = Math.max(1, Math.round(vh * dpr));
  const cacheH = Math.max(1, Math.round((vh + domPadY * 2) * dpr));
  if (!import_state.stageState.stageCanvas) {
    import_state.stageState.stageCanvas = document.createElement("canvas");
    import_state.stageState.stageCtx = import_state.stageState.stageCanvas.getContext("2d", { alpha: true });
    import_state.stageState.domCacheCanvas = document.createElement("canvas");
    import_state.stageState.domCacheCtx = import_state.stageState.domCacheCanvas.getContext("2d", { alpha: true });
    import_state.stageState.domBelowCanvas = document.createElement("canvas");
    import_state.stageState.domBelowCtx = import_state.stageState.domBelowCanvas.getContext("2d", { alpha: true });
  }
  if (import_state.stageState.stageCanvas.width !== bufW || import_state.stageState.stageCanvas.height !== bufH) {
    import_state.stageState.stageCanvas.width = bufW;
    import_state.stageState.stageCanvas.height = bufH;
    import_state.stageState.stageDirty = true;
  }
  if (import_state.stageState.domCacheCanvas && (import_state.stageState.domCacheCanvas.width !== bufW || import_state.stageState.domCacheCanvas.height !== cacheH)) {
    import_state.stageState.domCacheCanvas.width = bufW;
    import_state.stageState.domCacheCanvas.height = cacheH;
    import_state.stageState.domCacheDirty = true;
  }
  if (import_state.stageState.domBelowCanvas && (import_state.stageState.domBelowCanvas.width !== bufW || import_state.stageState.domBelowCanvas.height !== cacheH)) {
    import_state.stageState.domBelowCanvas.width = bufW;
    import_state.stageState.domBelowCanvas.height = cacheH;
    import_state.stageState.domCacheDirty = true;
  }
  return true;
}
function isWebGLActive() {
  for (const layer of import_state.stageState.zLayers.values()) {
    if (layer.renderer) return true;
  }
  return Boolean(import_state.stageState.offscreenParentLayer && import_state.stageState.offscreenParentLayer.renderer);
}
function ensureZLayer(zIndex, bufW, bufH) {
  if (typeof document === "undefined") return null;
  const docEl = document.documentElement;
  const vw = window.innerWidth || (docEl ? docEl.clientWidth : 1024);
  const vh = window.innerHeight || (docEl ? docEl.clientHeight : 768);
  const sysDpr = window.devicePixelRatio || 1;
  const w = bufW || Math.max(1, Math.round(vw * sysDpr));
  const h = bufH || Math.max(1, Math.round(vh * sysDpr));
  let layer = import_state.stageState.zLayers.get(zIndex);
  if (!layer) {
    const canvas = document.createElement("canvas");
    canvas.className = "lg-cluster-webgl-canvas";
    canvas.setAttribute("aria-hidden", "true");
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
    let renderer = null;
    try {
      renderer = new import_renderer.WebGLGlassRenderer(canvas, { desynchronized: false });
    } catch {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return null;
    }
    layer = { canvas, renderer };
    import_state.stageState.zLayers.set(zIndex, layer);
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
