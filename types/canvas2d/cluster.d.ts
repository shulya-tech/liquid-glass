/**
 * 2D Canvas Fused Cluster Compositor
 */
import type { LiquidGlassOptions, RenderElement } from '../core/types';
export interface ClusterBoxMetrics {
    cMinX: number;
    cMinY: number;
    boxW: number;
    boxH: number;
    cssMinX: number;
    cssMinY: number;
    cssW: number;
    cssH: number;
}
export declare function resetClusterRect(): void;
export declare function clearClusterOverlay(ctx: CanvasRenderingContext2D | null): void;
export declare function renderFusedCluster(ctx: CanvasRenderingContext2D, sourceCtx: CanvasRenderingContext2D, elements: RenderElement[], rawOptions?: LiquidGlassOptions, dpr?: number): ClusterBoxMetrics | undefined;
