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
  blitClusterToProxy: () => blitClusterToProxy,
  cleanupControllerProxies: () => cleanupControllerProxies,
  ensureOffscreenParentLayer: () => ensureOffscreenParentLayer,
  ensureParentProxy: () => ensureParentProxy,
  ensureSelfProxy: () => ensureSelfProxy,
  hideInactiveProxies: () => hideInactiveProxies
});
module.exports = __toCommonJS(stdin_exports);
var import_renderer = require("../webgl/renderer.cjs");
var import_state = require("./state.cjs");
function cleanupControllerProxies(ctrl) {
  const p = import_state.stageState.parentProxies.get(ctrl);
  if (p) {
    if (p.canvas && p.canvas.parentNode) p.canvas.parentNode.removeChild(p.canvas);
    import_state.stageState.parentProxies.delete(ctrl);
  }
  const s = import_state.stageState.selfProxies.get(ctrl);
  if (s) {
    if (s.canvas && s.canvas.parentNode) s.canvas.parentNode.removeChild(s.canvas);
    import_state.stageState.selfProxies.delete(ctrl);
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
function ensureSelfProxy(ctrl, elemRect, boxLeft, boxTop, boxRight, boxBottom, dpr) {
  const el = ctrl && ctrl.element;
  if (!el) return null;
  let proxy = import_state.stageState.selfProxies.get(ctrl);
  if (!proxy || proxy.el !== el) {
    if (proxy && proxy.canvas.parentNode) {
      proxy.canvas.parentNode.removeChild(proxy.canvas);
    }
    const canvas = document.createElement("canvas");
    canvas.className = "lg-webgl-canvas lg-self-proxy-canvas";
    canvas.setAttribute("aria-hidden", "true");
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
    const ctx = canvas.getContext("2d", { alpha: true });
    proxy = { canvas, ctx, el };
    import_state.stageState.selfProxies.set(ctrl, proxy);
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
  if (proxy._sLeft !== sLeft) {
    proxy.canvas.style.left = sLeft;
    proxy._sLeft = sLeft;
  }
  if (proxy._sTop !== sTop) {
    proxy.canvas.style.top = sTop;
    proxy._sTop = sTop;
  }
  if (proxy._sW !== sW) {
    proxy.canvas.style.width = sW;
    proxy._sW = sW;
  }
  if (proxy._sH !== sH) {
    proxy.canvas.style.height = sH;
    proxy._sH = sH;
  }
  if (proxy.canvas.style.visibility !== "visible") {
    proxy.canvas.style.visibility = "visible";
  }
  return proxy;
}
function ensureOffscreenParentLayer(bufW, bufH) {
  if (typeof document === "undefined") return null;
  if (!import_state.stageState.offscreenParentLayer) {
    const canvas = document.createElement("canvas");
    canvas.width = bufW;
    canvas.height = bufH;
    let renderer;
    try {
      renderer = new import_renderer.WebGLGlassRenderer(canvas, { preserveDrawingBuffer: true, desynchronized: false });
    } catch {
      return null;
    }
    import_state.stageState.offscreenParentLayer = { canvas, renderer };
  }
  if (import_state.stageState.offscreenParentLayer.canvas.width !== bufW || import_state.stageState.offscreenParentLayer.canvas.height !== bufH) {
    import_state.stageState.offscreenParentLayer.canvas.width = bufW;
    import_state.stageState.offscreenParentLayer.canvas.height = bufH;
  }
  return import_state.stageState.offscreenParentLayer;
}
function ensureParentProxy(clusterCtrls, boxLeft, boxTop, boxRight, boxBottom, dpr) {
  const firstCtrl = clusterCtrls[0];
  const firstEl = firstCtrl && firstCtrl.element;
  const parent = firstEl && firstEl.parentElement;
  if (!parent) return null;
  let earliestEl = firstEl;
  for (let i = 1; i < clusterCtrls.length; i++) {
    const candidate = clusterCtrls[i] && clusterCtrls[i].element;
    if (candidate && candidate.parentElement === parent && (earliestEl.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_PRECEDING) !== 0) {
      earliestEl = candidate;
    }
  }
  let proxy = import_state.stageState.parentProxies.get(firstCtrl);
  if (!proxy || proxy.parent !== parent) {
    if (proxy && proxy.canvas.parentNode) {
      proxy.canvas.parentNode.removeChild(proxy.canvas);
    }
    const parentSt = window.getComputedStyle(parent);
    if (parentSt.position === "static") {
      parent.style.position = "relative";
    }
    const canvas2 = document.createElement("canvas");
    canvas2.className = "lg-webgl-canvas lg-parent-proxy-canvas";
    canvas2.setAttribute("aria-hidden", "true");
    const elZ = window.getComputedStyle(earliestEl).zIndex;
    const zRule = elZ && elZ !== "auto" ? elZ : "0";
    canvas2.style.cssText = `
      position: absolute;
      left: 0;
      top: 0;
      pointer-events: none;
      display: block;
      visibility: visible;
      z-index: ${zRule};
    `;
    const anchorTarget = parent.firstChild || earliestEl;
    parent.insertBefore(canvas2, anchorTarget);
    const ctx = canvas2.getContext("2d", { alpha: true });
    proxy = { canvas: canvas2, ctx, parent };
    import_state.stageState.parentProxies.set(firstCtrl, proxy);
  } else if (parent.firstChild && proxy.canvas !== parent.firstChild && (earliestEl.compareDocumentPosition(proxy.canvas) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0) {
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
  if (proxy._sLeft !== sLeft) {
    canvas.style.left = sLeft;
    proxy._sLeft = sLeft;
  }
  if (proxy._sTop !== sTop) {
    canvas.style.top = sTop;
    proxy._sTop = sTop;
  }
  if (proxy._sW !== sW) {
    canvas.style.width = sW;
    proxy._sW = sW;
  }
  if (proxy._sH !== sH) {
    canvas.style.height = sH;
    proxy._sH = sH;
  }
  if (canvas.style.visibility !== "visible") {
    canvas.style.visibility = "visible";
  }
  return proxy;
}
function hideInactiveProxies(activeProxyCtrls, activeSelfProxyCtrls) {
  for (const [ctrl, proxy] of import_state.stageState.parentProxies.entries()) {
    if ((!activeProxyCtrls || !activeProxyCtrls.has(ctrl)) && proxy.canvas.style.visibility !== "hidden") {
      proxy.canvas.style.visibility = "hidden";
    }
  }
  for (const [ctrl, proxy] of import_state.stageState.selfProxies.entries()) {
    if ((!activeSelfProxyCtrls || !activeSelfProxyCtrls.has(ctrl)) && proxy.canvas.style.visibility !== "hidden") {
      proxy.canvas.style.visibility = "hidden";
    }
  }
}
