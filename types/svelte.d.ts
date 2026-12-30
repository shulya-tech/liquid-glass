import type { LiquidGlassOptions } from './core';
export interface SvelteActionReturn<T> {
    update?: (newOptions?: T) => void;
    destroy?: () => void;
}
export declare function liquidGlass(node: HTMLElement, options?: LiquidGlassOptions): SvelteActionReturn<LiquidGlassOptions>;
export { LiquidGlassController, createLiquidGlass, autoMount, OPTICAL_DEFAULTS, OPTICAL_LIMITS, scheduleStageRedraw, redrawStageNow, setUseWebGL, isWebGLActive } from './core';
export type { LiquidGlassOptions, OpticalOptions } from './core';
export default liquidGlass;
