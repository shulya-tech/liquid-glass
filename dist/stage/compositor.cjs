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
  captureViewportStage: () => captureViewportStage,
  composeLayeredStageCanvas: () => composeLayeredStageCanvas,
  isFullViewportCanvas: () => isFullViewportCanvas
});
module.exports = __toCommonJS(stdin_exports);
var import_dom = require("../core/dom.cjs");
var import_cache = require("../dom/cache.cjs");
var import_state = require("./state.cjs");
var import_layers = require("./layers.cjs");
function isFullViewportCanvas(c, vw, vh) {
  if (!c || !c.isConnected || c.width <= 0 || c.height <= 0) return false;
  const cr = c.getBoundingClientRect();
  return Math.abs(cr.left) < 1 && Math.abs(cr.top) < 1 && Math.abs(cr.width - vw) < 2 && Math.abs(cr.height - vh) < 2;
}
function captureViewportStage(customDpr = 0, _scanMinY = -40, _scanMaxY = 0, clusterBoxes = null, frosted = 0, domPadY = import_state.stageState.activeDomPadY) {
  if (!(0, import_layers.ensureStageBuffers)(customDpr, frosted, domPadY)) return void 0;
  const stageCanvas = import_state.stageState.stageCanvas;
  const stageCtx = import_state.stageState.stageCtx;
  const dpr = (0, import_dom.getDevicePixelRatio)(customDpr, frosted);
  const bw = stageCanvas.width;
  const bh = stageCanvas.height;
  const vw = Math.round(bw / dpr);
  const vh = Math.round(bh / dpr);
  if (!import_state.stageState.cachedUserBgCanvas || !import_state.stageState.cachedUserBgCanvas.isConnected) {
    import_state.stageState.cachedUserBgCanvas = null;
    const allCanvases = document.querySelectorAll("canvas");
    for (let i = 0; i < allCanvases.length; i++) {
      const c = allCanvases[i];
      if (c === stageCanvas || c === import_state.stageState.domCacheCanvas || c === import_state.stageState.domBelowCanvas || c.className && String(c.className).includes("lg-") || c.getAttribute("data-lg-ignore") === "true") {
        continue;
      }
      if (c.width > 0 && c.height > 0) {
        import_state.stageState.cachedUserBgCanvas = c;
        break;
      }
    }
  }
  const curScrollY = typeof window !== "undefined" ? window.scrollY || window.pageYOffset || 0 : 0;
  if (!import_state.stageState.domCacheDirty && import_state.stageState.domCacheCanvas && Math.abs(curScrollY - import_state.stageState.domCacheScrollY) > Math.max(0, domPadY - 40)) {
    import_state.stageState.domCacheDirty = true;
  }
  if (import_state.stageState.domCacheDirty || !import_state.stageState.domCacheCanvas) {
    const ch = import_state.stageState.domCacheCanvas ? import_state.stageState.domCacheCanvas.height : bh;
    const paddedClusterBoxes = clusterBoxes && clusterBoxes.length > 0 ? clusterBoxes.map((b) => {
      const p = typeof b.pad === "number" ? b.pad : domPadY;
      return {
        left: b.left,
        top: b.top - p,
        right: b.right,
        bottom: b.bottom + p
      };
    }) : null;
    const counts = (0, import_cache.renderDomSurfacesToCache)(
      import_state.stageState.domCacheCanvas,
      import_state.stageState.domCacheCtx,
      import_state.stageState.controllerRegistry,
      dpr,
      vw,
      vh,
      bw,
      ch,
      -domPadY,
      vh + domPadY,
      paddedClusterBoxes,
      import_state.stageState.domBelowCtx,
      import_state.stageState.cachedUserBgCanvas,
      -domPadY
    );
    import_state.stageState.domBelowHasContent = counts.belowCount > 0;
    import_state.stageState.domCacheHasContent = counts.aboveCount > 0;
    import_state.stageState.domCacheScrollY = curScrollY;
    import_state.stageState.domCacheDirty = false;
  }
  if (!import_state.stageState.domCacheHasContent && !import_state.stageState.domBelowHasContent && isFullViewportCanvas(import_state.stageState.cachedUserBgCanvas, vw, vh)) {
    return import_state.stageState.cachedUserBgCanvas;
  }
  stageCtx.clearRect(0, 0, bw, bh);
  const bodyBg = (0, import_layers.getBodyBg)();
  if (bodyBg && bodyBg !== "transparent") {
    stageCtx.fillStyle = bodyBg;
    stageCtx.fillRect(0, 0, bw, bh);
  }
  const domDyPx = Math.round((import_state.stageState.domCacheScrollY - curScrollY - domPadY) * dpr);
  if (import_state.stageState.domBelowHasContent && import_state.stageState.domBelowCanvas) {
    stageCtx.drawImage(import_state.stageState.domBelowCanvas, 0, domDyPx);
  }
  const userBg = import_state.stageState.cachedUserBgCanvas;
  if (userBg && userBg.width > 0 && userBg.height > 0) {
    try {
      const cr = userBg.getBoundingClientRect();
      if (cr.width > 0 && cr.height > 0) {
        stageCtx.drawImage(
          userBg,
          Math.round(cr.left * dpr),
          Math.round(cr.top * dpr),
          Math.round(cr.width * dpr),
          Math.round(cr.height * dpr)
        );
      }
    } catch {
    }
  }
  if (import_state.stageState.domCacheHasContent && import_state.stageState.domCacheCanvas) {
    stageCtx.drawImage(import_state.stageState.domCacheCanvas, 0, domDyPx);
  }
  return stageCanvas;
}
function composeLayeredStageCanvas(activeSourceCanvas, renderedLowerItems, zClusters, dpr, vw, vh, bufW, bufH, scanMinY, scanMaxY) {
  if (renderedLowerItems.length === 0) return null;
  const overlappingLower = [];
  const higherGlassBoxes = [];
  for (let hi = 0; hi < zClusters.length; hi++) {
    const hc = zClusters[hi];
    const hPad = hc.options && hc.options.rim || 16;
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
  if (overlappingLower.length === 0) return null;
  if (!import_state.stageState.layeredStageCanvas) {
    import_state.stageState.layeredStageCanvas = document.createElement("canvas");
    import_state.stageState.layeredStageCtx = import_state.stageState.layeredStageCanvas.getContext("2d", { alpha: true });
  }
  const layeredCanvas = import_state.stageState.layeredStageCanvas;
  const layeredCtx = import_state.stageState.layeredStageCtx;
  if (layeredCanvas.width !== bufW || layeredCanvas.height !== bufH) {
    layeredCanvas.width = bufW;
    layeredCanvas.height = bufH;
  }
  layeredCtx.clearRect(0, 0, bufW, bufH);
  layeredCtx.drawImage(activeSourceCanvas, 0, 0);
  const flushLowerGroup = (groupCanvases2, groupRoots2) => {
    const drawnNonProxy = /* @__PURE__ */ new Set();
    for (let gi = 0; gi < groupCanvases2.length; gi++) {
      const lower = groupCanvases2[gi];
      if (!lower.canvas) continue;
      if (lower.isProxy) {
        layeredCtx.drawImage(
          lower.canvas,
          Math.round(lower.boxLeft * dpr),
          Math.round(lower.boxTop * dpr)
        );
      } else if (!drawnNonProxy.has(lower.canvas)) {
        drawnNonProxy.add(lower.canvas);
        layeredCtx.drawImage(lower.canvas, 0, 0);
      }
    }
    if (groupRoots2.length > 0) {
      (0, import_cache.renderGlassSubtreesToCanvas)(
        layeredCanvas,
        layeredCtx,
        groupRoots2,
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
  return layeredCanvas;
}
