import type { GlassLayerRole, GlassPreset, LiquidGlassOptions, OpticalOptions } from './types';
/**
 * Optical configuration constants, boundary limits and options sanitizer
 */
export declare const DEFAULT_FUSION_DISTANCE = 88;
export declare const DEFAULT_DOM_CACHE_PAD = 200;
export declare const OPTICAL_DEFAULTS: Readonly<OpticalOptions>;
export declare const OPTICAL_LIMITS: Readonly<{
    rim: Readonly<{
        min: 4;
        max: 48;
    }>;
    ior: Readonly<{
        min: 1.05;
        max: 2.2;
    }>;
    height: Readonly<{
        min: 2;
        max: 50;
    }>;
    frosted: Readonly<{
        min: 0;
        max: 32;
    }>;
    dpr: Readonly<{
        min: 0.5;
        max: 3;
    }>;
    domCachePad: Readonly<{
        min: 0;
        max: 1200;
    }>;
}>;
/**
 * Default layer policies reserved for higher-level UI component kits.
 */
export declare const LAYER_ROLE_PRESETS: Readonly<Record<GlassLayerRole, GlassPreset>>;
export declare function clampNumber(val: unknown, fallback: number, min: number, max: number): number;
/**
 * Sanitizes and clamps optical configuration parameters to valid physical bounds
 */
export declare function normalizeOptions(options?: LiquidGlassOptions): OpticalOptions;
