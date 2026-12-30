/**
 * React Adapter for Liquid Glass UI
 */
import React from 'react';
import type { LiquidGlassOptions } from './core';
export interface LiquidGlassProps extends LiquidGlassOptions, React.HTMLAttributes<HTMLElement> {
    as?: React.ElementType;
    children?: React.ReactNode;
}
export declare function useLiquidGlass<T extends HTMLElement = HTMLElement>(options?: LiquidGlassOptions): React.RefObject<T | null>;
export declare const LiquidGlass: React.ForwardRefExoticComponent<LiquidGlassProps & React.RefAttributes<HTMLElement>>;
export { LiquidGlassController, createLiquidGlass, autoMount, OPTICAL_DEFAULTS, OPTICAL_LIMITS, scheduleStageRedraw, redrawStageNow, setUseWebGL, isWebGLActive } from './core';
export type { LiquidGlassOptions, OpticalOptions } from './core';
export default LiquidGlass;
