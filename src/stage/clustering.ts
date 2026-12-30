/**
 * Cluster Formation, Fusion Distance Grouping, and Hollow DOM Capture Bounds
 */

import { DEFAULT_DOM_CACHE_PAD, DEFAULT_FUSION_DISTANCE } from '../core/options';
import { getRectDistance, isIOSDevice } from '../core/dom';
import type {
  ClusterBox,
  LiquidGlassControllerLike,
  RectBounds,
  RenderCluster,
  RenderElement
} from '../core/types';
import { subtractHolesFromBox, trimHoleAgainstNeighbor, type Rect2D } from '../webgl/hollow-geometry';
import { stageState } from './state';

export interface VisibleControllerItem {
  ctrl: LiquidGlassControllerLike;
  rect: RectBounds;
  clipRect: { left: number; top: number; right: number; bottom: number } | null;
}

export interface ClusterBuildResult {
  clustersByZ: Map<number, RenderCluster[]>;
  nextClusterBoxes: ClusterBox[];
  nextDomCaptureBoxes: ClusterBox[];
  maxDomPad: number;
}

export function getClipRect(
  ctrl: LiquidGlassControllerLike
): { left: number; top: number; right: number; bottom: number } | null {
  const el = ctrl.element;
  if (!el || typeof window === 'undefined') return null;

  if (!ctrl._clipAncestors) {
    const ancestors: HTMLElement[] = [];
    let scrollContainer: HTMLElement | null = null;
    let cur = el.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      const st = window.getComputedStyle(cur);
      const ov = st.overflow;
      const ovX = st.overflowX;
      const ovY = st.overflowY;
      const isScrollable =
        ov === 'scroll' || ov === 'auto' || ov === 'overlay' ||
        ovX === 'scroll' || ovX === 'auto' || ovX === 'overlay' ||
        ovY === 'scroll' || ovY === 'auto' || ovY === 'overlay';
      if (
        isScrollable ||
        ov === 'hidden' || ov === 'clip' ||
        ovX === 'hidden' || ovX === 'clip' ||
        ovY === 'hidden' || ovY === 'clip'
      ) {
        ancestors.push(cur);
        if (!scrollContainer && isScrollable) {
          scrollContainer = cur;
        }
      }
      cur = cur.parentElement;
    }
    ctrl._clipAncestors = ancestors;
    ctrl._scrollContainer = scrollContainer;
  }

  const list = ctrl._clipAncestors;
  if (list.length === 0) return null;

  let left = -Infinity;
  let top = -Infinity;
  let right = Infinity;
  let bottom = Infinity;

  for (let i = 0; i < list.length; i++) {
    const anc = list[i];
    if (!anc.isConnected) {
      ctrl._clipAncestors = null;
      return getClipRect(ctrl);
    }
    const ar = anc.getBoundingClientRect();
    const cLeft = ar.left + anc.clientLeft;
    const cTop = ar.top + anc.clientTop;
    const cRight = cLeft + anc.clientWidth;
    const cBottom = cTop + anc.clientHeight;
    if (cLeft > left) left = cLeft;
    if (cTop > top) top = cTop;
    if (cRight < right) right = cRight;
    if (cBottom < bottom) bottom = cBottom;
  }

  return { left, top, right, bottom };
}

export function groupVisibleControllers(visible: VisibleControllerItem[]): {
  clusterGroups: Map<number, VisibleControllerItem[]>;
  isolated: VisibleControllerItem[];
} {
  const nextFusedPairs = new Set<string>();
  const n = visible.length;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;

  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i];
    return i;
  };
  const union = (i: number, j: number): void => {
    const ri = find(i);
    const rj = find(j);
    if (ri !== rj) parent[ri] = rj;
  };

  for (let i = 0; i < n; i++) {
    const zI = visible[i].ctrl._cachedZIndex ?? 20;
    const threshI = visible[i].ctrl.options.fusionDistance ?? DEFAULT_FUSION_DISTANCE;
    if (threshI <= 0) continue;
    for (let j = i + 1; j < n; j++) {
      const zJ = visible[j].ctrl._cachedZIndex ?? 20;
      if (zI !== zJ) continue;
      if (visible[i].ctrl._scrollContainer !== visible[j].ctrl._scrollContainer) continue;

      const threshJ = visible[j].ctrl.options.fusionDistance ?? DEFAULT_FUSION_DISTANCE;
      if (threshJ <= 0) continue;
      const baseThresh = Math.max(threshI, threshJ);
      const idA = (visible[i].ctrl as any)._id || i + 1;
      const idB = (visible[j].ctrl as any)._id || j + 1;
      const pairKey = idA < idB ? `${idA}:${idB}` : `${idB}:${idA}`;

      const wasFused = stageState.activeFusedPairs.has(pairKey);
      const exitThresh = baseThresh + 16;
      const currentThresh = wasFused ? exitThresh : baseThresh;

      const dist = getRectDistance(visible[i].rect, visible[j].rect);
      if (dist < currentThresh) {
        nextFusedPairs.add(pairKey);
        union(i, j);
      }
    }
  }

  stageState.activeFusedPairs = nextFusedPairs;

  const clusterGroups = new Map<number, VisibleControllerItem[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    if (!clusterGroups.has(root)) clusterGroups.set(root, []);
    clusterGroups.get(root)!.push(visible[i]);
  }

  const isolated: VisibleControllerItem[] = [];
  for (const group of clusterGroups.values()) {
    if (group.length === 1) isolated.push(group[0]);
  }

  return { clusterGroups, isolated };
}

export function buildClustersByZ(
  clusterGroups: Map<number, VisibleControllerItem[]>,
  dpr: number,
  bufW: number,
  bufH: number
): ClusterBuildResult {
  const clustersByZ = new Map<number, RenderCluster[]>();
  const nextClusterBoxes: ClusterBox[] = [];
  const nextDomCaptureBoxes: ClusterBox[] = [];
  let maxDomPad = 0;

  for (const group of clusterGroups.values()) {
    let minCssX = Infinity;
    let minCssY = Infinity;
    let maxCssX = -Infinity;
    let maxCssY = -Infinity;
    let maxRim = 16;

    for (let i = 0; i < group.length; i++) {
      const r = group[i].rect;
      if (r.left < minCssX) minCssX = r.left;
      if (r.top < minCssY) minCssY = r.top;
      if (r.right > maxCssX) maxCssX = r.right;
      if (r.bottom > maxCssY) maxCssY = r.bottom;
      const rimVal = group[i].ctrl.options.rim;
      if (typeof rimVal === 'number' && rimVal > maxRim) maxRim = rimVal;
    }

    let easedFusionSpan = 0;
    if (group.length > 1) {
      let groupMinDist = Infinity;
      let groupThresh = DEFAULT_FUSION_DISTANCE;
      for (let gi = 0; gi < group.length; gi++) {
        const tI = group[gi].ctrl.options.fusionDistance || DEFAULT_FUSION_DISTANCE;
        for (let gj = gi + 1; gj < group.length; gj++) {
          const d = getRectDistance(group[gi].rect, group[gj].rect);
          if (d < groupMinDist) {
            groupMinDist = d;
            groupThresh = Math.max(tI, group[gj].ctrl.options.fusionDistance || DEFAULT_FUSION_DISTANCE);
          }
        }
      }
      const clampedDist = Math.max(0, Math.min(groupMinDist, groupThresh));
      const tRamp = 1.0 - clampedDist / groupThresh;
      const bridgeRamp = tRamp * tRamp * (3.0 - 2.0 * tRamp);
      easedFusionSpan = Math.round(groupThresh * bridgeRamp);
    }

    const pad = maxRim + 28;
    let boxLeft = minCssX - pad;
    let boxTop = minCssY - pad;
    let boxRight = maxCssX + pad;
    let boxBottom = maxCssY + pad;

    let groupClip: { left: number; top: number; right: number; bottom: number } | null = null;
    for (let i = 0; i < group.length; i++) {
      const cr = group[i].clipRect;
      if (!cr) continue;
      if (!groupClip) {
        groupClip = { ...cr };
      } else {
        groupClip.left = Math.max(groupClip.left, cr.left);
        groupClip.top = Math.max(groupClip.top, cr.top);
        groupClip.right = Math.min(groupClip.right, cr.right);
        groupClip.bottom = Math.min(groupClip.bottom, cr.bottom);
      }
    }
    if (groupClip) {
      boxLeft = Math.max(boxLeft, groupClip.left);
      boxTop = Math.max(boxTop, groupClip.top);
      boxRight = Math.min(boxRight, groupClip.right);
      boxBottom = Math.min(boxBottom, groupClip.bottom);
    }

    const sx = Math.max(0, Math.floor(boxLeft * dpr));
    const syTop = Math.max(0, Math.floor(boxTop * dpr));
    const ex = Math.min(bufW, Math.ceil(boxRight * dpr));
    const eyBot = Math.min(bufH, Math.ceil(boxBottom * dpr));
    const sw = ex - sx;
    const sh = eyBot - syTop;
    if (sw <= 0 || sh <= 0) continue;

    const scissorY = bufH - eyBot;
    nextClusterBoxes.push({ left: boxLeft, top: boxTop, right: boxRight, bottom: boxBottom });

    const elements: RenderElement[] = group.map(({ ctrl, rect }) => ({
      x: rect.left,
      y: rect.top,
      w: rect.width,
      h: rect.height,
      borderRadius: ctrl._getRadius(),
      shape: ctrl._getShape(),
      tint: ctrl._tint,
      fused: group.length > 1
    }));

    const primaryCtrl = group[group.length - 1].ctrl;
    const zIndex = primaryCtrl._cachedZIndex ?? 20;
    let groupDomPad = 0;
    for (let gi = 0; gi < group.length; gi++) {
      const p = group[gi].ctrl.options.domCachePad;
      const padVal = typeof p === 'number' ? p : DEFAULT_DOM_CACHE_PAD;
      if (padVal > groupDomPad) groupDomPad = padVal;
    }
    if (groupDomPad > maxDomPad) maxDomPad = groupDomPad;

    let isHollowClear = true;
    for (let gi = 0; gi < group.length; gi++) {
      const gc = group[gi].ctrl;
      if ((gc.options.frosted || 0) > 0 || (gc._tint && gc._tint[3] > 0.001)) {
        isHollowClear = false;
        break;
      }
    }

    if (isHollowClear) {
      const holes: Rect2D[] = [];
      const fusionPad = group.length > 1 ? easedFusionSpan * 0.72 : 0;
      for (let gi = 0; gi < group.length; gi++) {
        const gItem = group[gi];
        const gc = gItem.ctrl;
        const elR = gItem.rect;
        const rimPad = (gc.options.rim || 16) + 4;
        const inset = Math.max(rimPad, gc._getRadius() || 0);
        const hole: Rect2D = {
          l: elR.left + inset,
          t: elR.top + inset,
          r: elR.right - inset,
          b: elR.bottom - inset
        };
        if (hole.r <= hole.l + 4 || hole.b <= hole.t + 4) continue;
        let valid = true;
        if (group.length > 1) {
          for (let gj = 0; gj < group.length; gj++) {
            if (gi === gj) continue;
            const nR = group[gj].rect;
            const nPad = fusionPad + ((group[gj].ctrl.options.rim || 16) + 4);
            if (
              !trimHoleAgainstNeighbor(
                hole,
                nR.left - nPad,
                nR.top - nPad,
                nR.right + nPad,
                nR.bottom + nPad
              )
            ) {
              valid = false;
              break;
            }
          }
        }
        if (valid) holes.push(hole);
      }
      if (holes.length > 0) {
        const subRects = subtractHolesFromBox(boxLeft, boxTop, boxRight, boxBottom, holes);
        for (let si = 0; si < subRects.length; si++) {
          const sr = subRects[si];
          nextDomCaptureBoxes.push({
            left: sr.l,
            top: sr.t,
            right: sr.r,
            bottom: sr.b,
            pad: groupDomPad
          });
        }
      } else {
        nextDomCaptureBoxes.push({
          left: boxLeft,
          top: boxTop,
          right: boxRight,
          bottom: boxBottom,
          pad: groupDomPad
        });
      }
    } else {
      nextDomCaptureBoxes.push({
        left: boxLeft,
        top: boxTop,
        right: boxRight,
        bottom: boxBottom,
        pad: groupDomPad
      });
    }

    const useSelfProxy = Boolean(isIOSDevice() && group.length === 1);

    if (!clustersByZ.has(zIndex)) {
      clustersByZ.set(zIndex, []);
    }
    clustersByZ.get(zIndex)!.push({
      elements,
      hasFused: group.length > 1,
      _ctrls: group.map((g) => g.ctrl),
      _anchorCtrl: primaryCtrl,
      _anchorLeft: group[group.length - 1].rect.left,
      _anchorTop: group[group.length - 1].rect.top,
      _elemRect: group.length === 1 ? group[0].rect : null,
      _useParentProxy: Boolean(primaryCtrl._scrollContainer || useSelfProxy),
      _useSelfProxy: useSelfProxy && !primaryCtrl._scrollContainer,
      _scrollContainer: primaryCtrl._scrollContainer || null,
      _boxLeft: boxLeft,
      _boxTop: boxTop,
      _boxRight: boxRight,
      _boxBottom: boxBottom,
      areaOriginX: 0,
      areaOriginY: 0,
      scissorX: sx,
      scissorY,
      scissorW: sw,
      scissorH: sh,
      options: {
        ...primaryCtrl.options,
        fusionDistance: easedFusionSpan
      }
    });
  }

  return { clustersByZ, nextClusterBoxes, nextDomCaptureBoxes, maxDomPad };
}
