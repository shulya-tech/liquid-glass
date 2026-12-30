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
  computeHollowHolesPx: () => computeHollowHolesPx,
  subtractHolesFromBox: () => subtractHolesFromBox,
  trimHoleAgainstNeighbor: () => trimHoleAgainstNeighbor
});
module.exports = __toCommonJS(stdin_exports);
function trimHoleAgainstNeighbor(hole, nL, nT, nR, nB, minSize = 4) {
  if (nR <= hole.l || nL >= hole.r || nB <= hole.t || nT >= hole.b) return true;
  let bestArea = 0;
  let bestEdge = 0;
  let bestVal = 0;
  const hw = hole.r - hole.l;
  const hh = hole.b - hole.t;
  if (nL > hole.l) {
    const a = (nL - hole.l) * hh;
    if (a > bestArea) {
      bestArea = a;
      bestEdge = 1;
      bestVal = nL;
    }
  }
  if (nR < hole.r) {
    const a = (hole.r - nR) * hh;
    if (a > bestArea) {
      bestArea = a;
      bestEdge = 2;
      bestVal = nR;
    }
  }
  if (nT > hole.t) {
    const a = hw * (nT - hole.t);
    if (a > bestArea) {
      bestArea = a;
      bestEdge = 3;
      bestVal = nT;
    }
  }
  if (nB < hole.b) {
    const a = hw * (hole.b - nB);
    if (a > bestArea) {
      bestArea = a;
      bestEdge = 4;
      bestVal = nB;
    }
  }
  if (bestEdge === 0) return false;
  if (bestEdge === 1) hole.r = bestVal;
  else if (bestEdge === 2) hole.l = bestVal;
  else if (bestEdge === 3) hole.b = bestVal;
  else if (bestEdge === 4) hole.t = bestVal;
  return hole.r - hole.l > minSize && hole.b - hole.t > minSize;
}
function subtractHolesFromBox(bL, bT, bR, bB, holes) {
  let rects = [{ l: bL, t: bT, r: bR, b: bB }];
  for (let hi = 0; hi < holes.length; hi++) {
    const hole = holes[hi];
    const next = [];
    for (let ri = 0; ri < rects.length; ri++) {
      const r = rects[ri];
      if (hole.r <= r.l || hole.l >= r.r || hole.b <= r.t || hole.t >= r.b) {
        next.push(r);
        continue;
      }
      const cL = Math.max(r.l, hole.l);
      const cR = Math.min(r.r, hole.r);
      const cT = Math.max(r.t, hole.t);
      const cB = Math.min(r.b, hole.b);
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
function computeHollowHolesPx(cElements, count, dpr, rimPx, fusionPadPx) {
  const holes = [];
  for (let i = 0; i < count; i++) {
    const el = cElements[i];
    const radPx = Math.min((el.borderRadius || 0) * dpr, el.w * 0.5 * dpr, el.h * 0.5 * dpr);
    const insetPx = Math.max(rimPx, radPx) + 2 * dpr;
    const hole = {
      l: el.x * dpr + insetPx,
      t: el.y * dpr + insetPx,
      r: (el.x + el.w) * dpr - insetPx,
      b: (el.y + el.h) * dpr - insetPx
    };
    if (hole.r <= hole.l + 4 || hole.b <= hole.t + 4) continue;
    let valid = true;
    if (count > 1 && fusionPadPx > 1e-3) {
      const nPad = fusionPadPx + rimPx + 2 * dpr;
      for (let j = 0; j < count; j++) {
        if (i === j) continue;
        const nb = cElements[j];
        if (!trimHoleAgainstNeighbor(
          hole,
          nb.x * dpr - nPad,
          nb.y * dpr - nPad,
          (nb.x + nb.w) * dpr + nPad,
          (nb.y + nb.h) * dpr + nPad,
          4
        )) {
          valid = false;
          break;
        }
      }
    }
    if (valid) holes.push(hole);
  }
  return holes;
}
