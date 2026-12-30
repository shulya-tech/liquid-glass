/**
 * High-Performance 2D WebGL Screen-Space Liquid Glass Compositor
 */
import type { LiquidGlassOptions, RenderElement } from '../core/types';
export interface WebGLRenderCluster {
    elements: RenderElement[];
    hasFused?: boolean;
    options?: LiquidGlassOptions;
    areaOriginX?: number;
    areaOriginY?: number;
    scissorX: number;
    scissorY: number;
    scissorW: number;
    scissorH: number;
}
export interface WebGLRenderParams {
    sourceCanvas: HTMLCanvasElement | null;
    elements?: RenderElement[];
    clusters?: WebGLRenderCluster[] | null;
    options?: LiquidGlassOptions;
    dpr?: number;
    sourceCanvasDirty?: boolean;
}
export declare class WebGLGlassRenderer {
    canvas: HTMLCanvasElement;
    gl: WebGLRenderingContext | null;
    contextLost: boolean;
    hasSourceTex: boolean;
    private _onContextLost;
    private _onContextRestored;
    private programUnfused;
    private programFused;
    private quadBuffer;
    private hollowBuffer;
    private _hollowVerts;
    private _unfusedLocs;
    private _fusedLocs;
    private _rectsBuf;
    private _paramsBuf;
    private _tintsBuf;
    private sourceTex;
    private sourceTexW;
    private sourceTexH;
    private lutTex;
    private blurPass;
    constructor(canvas: HTMLCanvasElement, contextOptions?: WebGLContextAttributes);
    private _getMainLocations;
    private _drawCluster;
    private _drawDisjointHollowRects;
    private _drawQuad;
    render({ sourceCanvas, elements, clusters, options, dpr, sourceCanvasDirty }: WebGLRenderParams): void;
    destroy(): void;
}
