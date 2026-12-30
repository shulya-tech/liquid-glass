/**
 * Stage Viewport Capture & Multi-Layer Compositor
 */
import type { ClusterBox, RenderCluster } from '../core/types';
import type { RenderedLowerItem } from './proxies';
export declare function isFullViewportCanvas(c: HTMLCanvasElement | null, vw: number, vh: number): boolean;
export declare function captureViewportStage(customDpr?: number, _scanMinY?: number, _scanMaxY?: number, clusterBoxes?: ClusterBox[] | null, frosted?: number, domPadY?: number): HTMLCanvasElement | undefined;
export declare function composeLayeredStageCanvas(activeSourceCanvas: HTMLCanvasElement, renderedLowerItems: RenderedLowerItem[], zClusters: RenderCluster[], dpr: number, vw: number, vh: number, bufW: number, bufH: number, scanMinY: number, scanMaxY: number): HTMLCanvasElement | null;
