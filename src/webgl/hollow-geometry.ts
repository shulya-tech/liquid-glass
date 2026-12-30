/**
 * Hollow Clear-Glass Geometry Builder
 * Computes non-overlapping perimeter rectangles around safe interior cutouts
 * (for both isolated and fused clear untinted glass clusters).
 */

import type { RenderElement } from '../core/types';

export interface Rect2D {
  l: number;
  t: number;
  r: number;
  b: number;
}

export function trimHoleAgainstNeighbor(
  hole: Rect2D,
  nL: number,
  nT: number,
  nR: number,
  nB: number,
  minSize = 4
): boolean {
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

export function subtractHolesFromBox(
  bL: number,
  bT: number,
  bR: number,
  bB: number,
  holes: Rect2D[]
): Rect2D[] {
  let rects: Rect2D[] = [{ l: bL, t: bT, r: bR, b: bB }];
  for (let hi = 0; hi < holes.length; hi++) {
    const hole = holes[hi];
    const next: Rect2D[] = [];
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

export function computeHollowHolesPx(
  cElements: RenderElement[],
  count: number,
  dpr: number,
  rimPx: number,
  fusionPadPx: number
): Rect2D[] {
  const holes: Rect2D[] = [];
  for (let i = 0; i < count; i++) {
    const el = cElements[i];
    const radPx = Math.min((el.borderRadius || 0) * dpr, el.w * 0.5 * dpr, el.h * 0.5 * dpr);
    const insetPx = Math.max(rimPx, radPx) + 2.0 * dpr;
    const hole: Rect2D = {
      l: el.x * dpr + insetPx,
      t: el.y * dpr + insetPx,
      r: (el.x + el.w) * dpr - insetPx,
      b: (el.y + el.h) * dpr - insetPx
    };
    if (hole.r <= hole.l + 4.0 || hole.b <= hole.t + 4.0) continue;

    let valid = true;
    if (count > 1 && fusionPadPx > 0.001) {
      const nPad = fusionPadPx + rimPx + 2.0 * dpr;
      for (let j = 0; j < count; j++) {
        if (i === j) continue;
        const nb = cElements[j];
        if (
          !trimHoleAgainstNeighbor(
            hole,
            nb.x * dpr - nPad,
            nb.y * dpr - nPad,
            (nb.x + nb.w) * dpr + nPad,
            (nb.y + nb.h) * dpr + nPad,
            4.0
          )
        ) {
          valid = false;
          break;
        }
      }
    }
    if (valid) holes.push(hole);
  }
  return holes;
}
