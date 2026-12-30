/**
 * Angular Adapter for Liquid Glass UI
 */
import { LiquidGlassController } from './core';
import type { LiquidGlassOptions } from './core';
export type ElementRefLike = {
    nativeElement: HTMLElement;
} | HTMLElement;
export declare class LiquidGlassDirective {
    el: HTMLElement;
    rim: number;
    ior: number;
    height: number;
    frosted: number;
    fusionDistance: number;
    zIndex: number | 'auto' | undefined;
    enabled: boolean;
    dpr: number;
    domCachePad: number;
    liquidGlass: LiquidGlassOptions | null;
    private _controller;
    constructor(elementRef: ElementRefLike);
    private _buildOpts;
    ngOnInit(): void;
    ngOnChanges(): void;
    ngOnDestroy(): void;
}
export declare function attachAngularLiquidGlass(elementRef: ElementRefLike, options?: LiquidGlassOptions): LiquidGlassController;
export { LiquidGlassController, createLiquidGlass, autoMount, OPTICAL_DEFAULTS, OPTICAL_LIMITS, scheduleStageRedraw, redrawStageNow, setUseWebGL, isWebGLActive } from './core';
export type { LiquidGlassOptions, OpticalOptions } from './core';
export default LiquidGlassDirective;
