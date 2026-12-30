import { LiquidGlassController } from './core';
import type { LiquidGlassOptions } from './core';
export interface SolidLiquidGlassProps extends LiquidGlassOptions {
    as?: string;
    className?: string;
    class?: string;
    style?: string | Record<string, string | number>;
    children?: unknown;
    ref?: (el: HTMLElement) => void;
    [key: string]: unknown;
}
export declare function liquidGlass(el: HTMLElement, accessor?: (() => LiquidGlassOptions) | LiquidGlassOptions): LiquidGlassController;
export declare function LiquidGlass(props: SolidLiquidGlassProps): HTMLElement;
export { LiquidGlassController, createLiquidGlass, autoMount, OPTICAL_DEFAULTS, OPTICAL_LIMITS, scheduleStageRedraw, redrawStageNow, setUseWebGL, isWebGLActive } from './core';
export type { LiquidGlassOptions, OpticalOptions } from './core';
export default liquidGlass;
