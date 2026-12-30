/**
 * Shared Stage State & Headless Metrics
 * Uses a global singleton so multiple sub-path entry points always share one scene graph.
 */
import type { ClusterBox, LiquidGlassControllerLike } from '../core/types';
import type { WebGLGlassRenderer } from '../webgl/renderer';
export interface ZLayerEntry {
    canvas: HTMLCanvasElement;
    renderer: WebGLGlassRenderer | null;
    _anchors?: Array<{
        ctrl: LiquidGlassControllerLike | null;
        left: number;
        top: number;
    }>;
}
export interface ProxyEntry {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D | null;
    parent?: HTMLElement;
    el?: HTMLElement;
    _sLeft?: string;
    _sTop?: string;
    _sW?: string;
    _sH?: string;
}
export interface OffscreenLayerEntry {
    canvas: HTMLCanvasElement;
    renderer: WebGLGlassRenderer;
}
export interface StageStats {
    controllerCount: number;
    zLayerCount: number;
    activeProxyCount: number;
    activeDomPadY: number;
    domCacheDirty: boolean;
    stageDirty: boolean;
}
export interface StageState {
    controllerRegistry: Set<LiquidGlassControllerLike>;
    stageCanvas: HTMLCanvasElement | null;
    stageCtx: CanvasRenderingContext2D | null;
    domCacheCanvas: HTMLCanvasElement | null;
    domCacheCtx: CanvasRenderingContext2D | null;
    domBelowCanvas: HTMLCanvasElement | null;
    domBelowCtx: CanvasRenderingContext2D | null;
    layeredStageCanvas: HTMLCanvasElement | null;
    layeredStageCtx: CanvasRenderingContext2D | null;
    activeDomPadY: number;
    domCacheDirty: boolean;
    domCacheHasContent: boolean;
    domBelowHasContent: boolean;
    domCacheScrollY: number;
    lastScrollEventTime: number;
    zLayers: Map<number, ZLayerEntry>;
    activeFusedPairs: Set<string>;
    activeClusterBoxes: ClusterBox[];
    rafScheduled: boolean;
    rafId: number;
    stageDirty: boolean;
    listenersAttached: boolean;
    animationWindowUntil: number;
    activeTransitionCount: number;
    cachedBodyBg: string;
    cachedBodyBgClean: string;
    offscreenParentLayer: OffscreenLayerEntry | null;
    parentProxies: Map<LiquidGlassControllerLike, ProxyEntry>;
    selfProxies: Map<LiquidGlassControllerLike, ProxyEntry>;
    activeScrollContainers: Map<HTMLElement, number>;
    cachedUserBgCanvas: HTMLCanvasElement | null;
    lastRenderScrollX: number;
    lastRenderScrollY: number;
    viewportObserver: IntersectionObserver | null;
}
export declare const stageState: StageState;
export declare const controllerRegistry: Set<LiquidGlassControllerLike>;
export declare function getStageStats(): StageStats;
