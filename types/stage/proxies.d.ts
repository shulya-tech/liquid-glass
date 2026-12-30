/**
 * Scroll-Container Parent Proxies & iOS Self Proxies
 */
import type { LiquidGlassControllerLike, RectBounds, RenderCluster } from '../core/types';
import { type OffscreenLayerEntry, type ProxyEntry } from './state';
export interface RenderedLowerItem {
    canvas: HTMLCanvasElement;
    isProxy: boolean;
    boxLeft: number;
    boxTop: number;
    boxRight: number;
    boxBottom: number;
    elemLeft: number;
    elemTop: number;
    elemRight: number;
    elemBottom: number;
    zIndex: number;
    ctrls: LiquidGlassControllerLike[];
}
export declare function cleanupControllerProxies(ctrl: LiquidGlassControllerLike): void;
export declare function blitClusterToProxy(proxy: ProxyEntry | null, c: RenderCluster, sourceCanvas: HTMLCanvasElement, bufW: number, bufH: number, dpr: number, renderedLowerItems: RenderedLowerItem[], zIndex?: number): void;
export declare function ensureSelfProxy(ctrl: LiquidGlassControllerLike, elemRect: RectBounds, boxLeft: number, boxTop: number, boxRight: number, boxBottom: number, dpr: number): ProxyEntry | null;
export declare function ensureOffscreenParentLayer(bufW: number, bufH: number): OffscreenLayerEntry | null;
export declare function ensureParentProxy(clusterCtrls: LiquidGlassControllerLike[], boxLeft: number, boxTop: number, boxRight: number, boxBottom: number, dpr: number): ProxyEntry | null;
export declare function hideInactiveProxies(activeProxyCtrls?: Set<LiquidGlassControllerLike>, activeSelfProxyCtrls?: Set<LiquidGlassControllerLike>): void;
