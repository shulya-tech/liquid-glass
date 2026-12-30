/**
 * Core TypeScript types and public contracts for @shulya/liquid-glass
 */
export type GlassShape = 'rect' | 'circle';
/**
 * Semantic layer roles for future UI component presets and automatic zIndex/load policies.
 */
export type GlassLayerRole = 'surface' | 'floating' | 'overlay';
export interface OpticalOptions {
    rim: number;
    ior: number;
    height: number;
    frosted: number;
    fusionDistance: number;
    dpr: number;
    domCachePad: number;
}
export interface LiquidGlassOptions extends Partial<OpticalOptions> {
    zIndex?: number | 'auto';
    enabled?: boolean;
    borderRadius?: number | null;
    layerRole?: GlassLayerRole;
}
export interface GlassPreset extends Partial<OpticalOptions> {
    zIndex?: number;
    layerRole?: GlassLayerRole;
}
export type RgbaTuple = [number, number, number, number];
export interface ClusterBox {
    left: number;
    top: number;
    right: number;
    bottom: number;
    pad?: number;
}
export interface RectBounds {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
}
export interface RenderElement {
    x: number;
    y: number;
    w: number;
    h: number;
    borderRadius: number;
    shape: GlassShape;
    tint: RgbaTuple | null;
    fused: boolean;
}
export interface RenderCluster {
    elements: RenderElement[];
    hasFused: boolean;
    solidCenter?: boolean;
    scissorX: number;
    scissorY: number;
    scissorW: number;
    scissorH: number;
    areaOriginX?: number;
    areaOriginY?: number;
    options: OpticalOptions & {
        zIndex?: number | 'auto';
        enabled?: boolean;
        borderRadius?: number | null;
    };
    _ctrls: LiquidGlassControllerLike[];
    _anchorCtrl: LiquidGlassControllerLike | null;
    _anchorLeft: number;
    _anchorTop: number;
    _elemRect: RectBounds | null;
    _useParentProxy: boolean;
    _useSelfProxy: boolean;
    _scrollContainer: HTMLElement | null;
    _boxLeft: number;
    _boxTop: number;
    _boxRight: number;
    _boxBottom: number;
}
export interface LiquidGlassControllerLike {
    element: HTMLElement | null;
    options: OpticalOptions & {
        zIndex?: number | 'auto';
        enabled: boolean;
        borderRadius?: number | null;
    };
    enabled: boolean;
    _mounted: boolean;
    _inViewport: boolean;
    _rectDirty: boolean;
    _scrollContainer: HTMLElement | null;
    _clipAncestors: HTMLElement[] | null;
    _cachedZIndex: number;
    _cachedRadius: number | undefined;
    _tint: RgbaTuple | null;
    _lut: {
        r: number;
        i: number;
        h: number;
        dpr: number;
        gX: Float32Array;
        gY: Float32Array;
        fbo: unknown;
    } | null;
    _getRect(): RectBounds;
    _getRadius(): number;
    _getShape(): GlassShape;
    _getTint(): RgbaTuple | null;
    _computeZIndex(): number;
    invalidateRect(): void;
    setRectPosition(left: number, top: number): void;
    clearManualPosition(): void;
    update(newOptions?: LiquidGlassOptions): void;
    refresh(): void;
    destroy(): void;
}
