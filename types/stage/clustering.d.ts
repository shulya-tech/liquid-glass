/**
 * Cluster Formation, Fusion Distance Grouping, and Hollow DOM Capture Bounds
 */
import type { ClusterBox, LiquidGlassControllerLike, RectBounds, RenderCluster } from '../core/types';
export interface VisibleControllerItem {
    ctrl: LiquidGlassControllerLike;
    rect: RectBounds;
    clipRect: {
        left: number;
        top: number;
        right: number;
        bottom: number;
    } | null;
}
export interface ClusterBuildResult {
    clustersByZ: Map<number, RenderCluster[]>;
    nextClusterBoxes: ClusterBox[];
    nextDomCaptureBoxes: ClusterBox[];
    maxDomPad: number;
}
export declare function getClipRect(ctrl: LiquidGlassControllerLike): {
    left: number;
    top: number;
    right: number;
    bottom: number;
} | null;
export declare function groupVisibleControllers(visible: VisibleControllerItem[]): {
    clusterGroups: Map<number, VisibleControllerItem[]>;
    isolated: VisibleControllerItem[];
};
export declare function buildClustersByZ(clusterGroups: Map<number, VisibleControllerItem[]>, dpr: number, bufW: number, bufH: number): ClusterBuildResult;
