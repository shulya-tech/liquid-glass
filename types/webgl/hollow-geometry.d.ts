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
export declare function trimHoleAgainstNeighbor(hole: Rect2D, nL: number, nT: number, nR: number, nB: number, minSize?: number): boolean;
export declare function subtractHolesFromBox(bL: number, bT: number, bR: number, bB: number, holes: Rect2D[]): Rect2D[];
export declare function computeHollowHolesPx(cElements: RenderElement[], count: number, dpr: number, rimPx: number, fusionPadPx: number): Rect2D[];
