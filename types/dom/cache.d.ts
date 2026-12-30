/**
 * Universal Region-Only DOM Surface Cache Painter
 */
import type { ClusterBox, LiquidGlassControllerLike } from '../core/types';
export interface DomPaintCounts {
    belowCount: number;
    aboveCount: number;
}
export declare function paintDomSurfaces(aboveCtx: CanvasRenderingContext2D, dpr: number, vw: number, bw: number, bh: number, minY: number, maxY: number, originY: number, clusterBoxes?: ClusterBox[] | null, controllerRegistry?: Set<LiquidGlassControllerLike> | null, belowCtx?: CanvasRenderingContext2D | null, bgCanvas?: HTMLCanvasElement | null, onlyElements?: Element[] | null): DomPaintCounts;
export declare function renderGlassSubtreesToCanvas(targetCanvas: HTMLCanvasElement | null, targetCtx: CanvasRenderingContext2D | null, rootElements: Element[] | null, dpr: number, vw: number, vh: number, bw: number, bh: number, scanMinY?: number, scanMaxY?: number, clusterBoxes?: ClusterBox[] | null): DomPaintCounts;
export declare function renderDomSurfacesToCache(domCacheCanvas: HTMLCanvasElement | null, domCacheCtx: CanvasRenderingContext2D | null, controllerRegistry: Set<LiquidGlassControllerLike>, dpr: number, vw: number, vh: number, bw: number, bh: number, scanMinY?: number, scanMaxY?: number, clusterBoxes?: ClusterBox[] | null, domBelowCtx?: CanvasRenderingContext2D | null, bgCanvas?: HTMLCanvasElement | null, originY?: number): DomPaintCounts;
