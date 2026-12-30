import { getDevicePixelRatio } from "../core/dom.mjs";
import { renderDomSurfacesToCache, renderGlassSubtreesToCanvas } from "../dom/cache.mjs";
import { stageState } from "./state.mjs";
import { ensureStageBuffers, getBodyBg } from "./layers.mjs";
function isFullViewportCanvas(c, vw, vh) {
  if (!c || !c.isConnected || c.width <= 0 || c.height <= 0) return false;
  const cr = c.getBoundingClientRect();
  return Math.abs(cr.left) < 1 && Math.abs(cr.top) < 1 && Math.abs(cr.width - vw) < 2 && Math.abs(cr.height - vh) < 2;
}
function captureViewportStage(customDpr = 0, _scanMinY = -40, _scanMaxY = 0, clusterBoxes = null, frosted = 0, domPadY = stageState.activeDomPadY) {
  if (!ensureStageBuffers(customDpr, frosted, domPadY)) return void 0;
  const stageCanvas = stageState.stageCanvas;
  const stageCtx = stageState.stageCtx;
  const dpr = getDevicePixelRatio(customDpr, frosted);
  const bw = stageCanvas.width;
  const bh = stageCanvas.height;
  const vw = Math.round(bw / dpr);
  const vh = Math.round(bh / dpr);
  if (!stageState.cachedUserBgCanvas || !stageState.cachedUserBgCanvas.isConnected) {
    stageState.cachedUserBgCanvas = null;
    const allCanvases = document.querySelectorAll("canvas");
    for (let i = 0; i < allCanvases.length; i++) {
      const c = allCanvases[i];
      if (c === stageCanvas || c === stageState.domCacheCanvas || c === stageState.domBelowCanvas || c.className && String(c.className).includes("lg-") || c.getAttribute("data-lg-ignore") === "true") {
        continue;
      }
      if (c.width > 0 && c.height > 0) {
        stageState.cachedUserBgCanvas = c;
        break;
      }
    }
  }
  const curScrollY = typeof window !== "undefined" ? window.scrollY || window.pageYOffset || 0 : 0;
  if (!stageState.domCacheDirty && stageState.domCacheCanvas && Math.abs(curScrollY - stageState.domCacheScrollY) > Math.max(0, domPadY - 40)) {
    stageState.domCacheDirty = true;
  }
  if (stageState.domCacheDirty || !stageState.domCacheCanvas) {
    const ch = stageState.domCacheCanvas ? stageState.domCacheCanvas.height : bh;
    const paddedClusterBoxes = clusterBoxes && clusterBoxes.length > 0 ? clusterBoxes.map((b) => {
      const p = typeof b.pad === "number" ? b.pad : domPadY;
      return {
        left: b.left,
        top: b.top - p,
        right: b.right,
        bottom: b.bottom + p
      };
    }) : null;
    const counts = renderDomSurfacesToCache(
      stageState.domCacheCanvas,
      stageState.domCacheCtx,
      stageState.controllerRegistry,
      dpr,
      vw,
      vh,
      bw,
      ch,
      -domPadY,
      vh + domPadY,
      paddedClusterBoxes,
      stageState.domBelowCtx,
      stageState.cachedUserBgCanvas,
      -domPadY
    );
    stageState.domBelowHasContent = counts.belowCount > 0;
    stageState.domCacheHasContent = counts.aboveCount > 0;
    stageState.domCacheScrollY = curScrollY;
    stageState.domCacheDirty = false;
  }
  if (!stageState.domCacheHasContent && !stageState.domBelowHasContent && isFullViewportCanvas(stageState.cachedUserBgCanvas, vw, vh)) {
    return stageState.cachedUserBgCanvas;
  }
  stageCtx.clearRect(0, 0, bw, bh);
  const bodyBg = getBodyBg();
  if (bodyBg && bodyBg !== "transparent") {
    stageCtx.fillStyle = bodyBg;
    stageCtx.fillRect(0, 0, bw, bh);
  }
  const domDyPx = Math.round((stageState.domCacheScrollY - curScrollY - domPadY) * dpr);
  if (stageState.domBelowHasContent && stageState.domBelowCanvas) {
    stageCtx.drawImage(stageState.domBelowCanvas, 0, domDyPx);
  }
  const userBg = stageState.cachedUserBgCanvas;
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
  if (stageState.domCacheHasContent && stageState.domCacheCanvas) {
    stageCtx.drawImage(stageState.domCacheCanvas, 0, domDyPx);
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
  if (!stageState.layeredStageCanvas) {
    stageState.layeredStageCanvas = document.createElement("canvas");
    stageState.layeredStageCtx = stageState.layeredStageCanvas.getContext("2d", { alpha: true });
  }
  const layeredCanvas = stageState.layeredStageCanvas;
  const layeredCtx = stageState.layeredStageCtx;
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
      renderGlassSubtreesToCanvas(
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
export {
  captureViewportStage,
  composeLayeredStageCanvas,
  isFullViewportCanvas
};
