/**
 * Universal DOM Controller: turns any HTMLElement into an interactive Liquid Glass surface
 */
import type { GlassShape, LiquidGlassControllerLike, LiquidGlassOptions, OpticalOptions, RectBounds, RgbaTuple } from './types';
export declare const DEFAULT_SHADOW = "0 14px 28px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(0, 0, 0, 0.06)";
export type ManagedGlassElement = HTMLElement & {
    _lgController?: LiquidGlassController;
};
export declare class LiquidGlassController implements LiquidGlassControllerLike {
    _id: number;
    element: ManagedGlassElement | null;
    options: OpticalOptions & {
        zIndex?: number | 'auto';
        enabled: boolean;
        borderRadius?: number | null;
    };
    enabled: boolean;
    _canvas: HTMLCanvasElement | null;
    _ctx: CanvasRenderingContext2D | null;
    _lensImg: ImageData | null;
    _lut: LiquidGlassControllerLike['_lut'];
    _ro: ResizeObserver | null;
    _mo: MutationObserver | null;
    _tint: RgbaTuple;
    _savedBg: string;
    _savedShadow: string;
    _cachedZIndex: number;
    _cachedRadius: number | undefined;
    _mounted: boolean;
    _fused: boolean;
    _rect: RectBounds | null;
    _rectDirty: boolean;
    _isManualPos: boolean;
    _inViewport: boolean;
    _scrollContainer: HTMLElement | null;
    _clipAncestors: HTMLElement[] | null;
    constructor(element: HTMLElement | null, options?: LiquidGlassOptions);
    _computeZIndex(): number;
    private _init;
    _ensureFallbackCanvas(): boolean;
    getRect(): RectBounds | null;
    _getRect(): RectBounds;
    invalidateRect(): void;
    setRectPosition(x: number, y: number): void;
    clearManualPosition(): void;
    setZIndex(z: number): void;
    _getRadius(): number;
    _getShape(): GlassShape;
    _getTint(): RgbaTuple | null;
    isTouchingAny(threshold?: number): boolean;
    update(newOptions?: LiquidGlassOptions): void;
    refresh(): void;
    destroy(): void;
}
export declare function createLiquidGlass(target: string | HTMLElement | null, options?: LiquidGlassOptions): LiquidGlassController;
export declare function autoMount(selectorOrOptions?: string | (LiquidGlassOptions & {
    selector?: string;
}), defaultOptions?: LiquidGlassOptions): () => void;
