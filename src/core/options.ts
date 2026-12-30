import type { GlassLayerRole, GlassPreset, LiquidGlassOptions, OpticalOptions } from './types';

/**
 * Optical configuration constants, boundary limits and options sanitizer
 */

export const DEFAULT_FUSION_DISTANCE = 88;
export const DEFAULT_DOM_CACHE_PAD = 200;

export const OPTICAL_DEFAULTS: Readonly<OpticalOptions> = Object.freeze({
  rim: 16,
  ior: 1.46,
  height: 18,
  frosted: 0,
  fusionDistance: 88,
  dpr: 0,
  domCachePad: 200
});

export const OPTICAL_LIMITS = Object.freeze({
  rim: Object.freeze({ min: 4, max: 48 }),
  ior: Object.freeze({ min: 1.05, max: 2.2 }),
  height: Object.freeze({ min: 2, max: 50 }),
  frosted: Object.freeze({ min: 0, max: 32 }),
  dpr: Object.freeze({ min: 0.5, max: 3.0 }),
  domCachePad: Object.freeze({ min: 0, max: 1200 })
});

/**
 * Default layer policies reserved for higher-level UI component kits.
 */
export const LAYER_ROLE_PRESETS: Readonly<Record<GlassLayerRole, GlassPreset>> = Object.freeze({
  surface: Object.freeze({ zIndex: 20, domCachePad: 200, frosted: 0, layerRole: 'surface' }),
  floating: Object.freeze({ zIndex: 50, domCachePad: 200, frosted: 8, layerRole: 'floating' }),
  overlay: Object.freeze({ zIndex: 80, domCachePad: 200, frosted: 12, layerRole: 'overlay' })
});

export function clampNumber(val: unknown, fallback: number, min: number, max: number): number {
  const num = typeof val === 'number' && !Number.isNaN(val) ? val : fallback;
  return Math.max(min, Math.min(max, num));
}

/**
 * Sanitizes and clamps optical configuration parameters to valid physical bounds
 */
export function normalizeOptions(options: LiquidGlassOptions = {}): OpticalOptions {
  const rolePreset = options.layerRole ? LAYER_ROLE_PRESETS[options.layerRole] : undefined;
  const merged = rolePreset ? { ...rolePreset, ...options } : options;

  return {
    rim: clampNumber(
      merged.rim,
      OPTICAL_DEFAULTS.rim,
      OPTICAL_LIMITS.rim.min,
      OPTICAL_LIMITS.rim.max
    ),
    ior: clampNumber(
      merged.ior,
      OPTICAL_DEFAULTS.ior,
      OPTICAL_LIMITS.ior.min,
      OPTICAL_LIMITS.ior.max
    ),
    height: clampNumber(
      merged.height,
      OPTICAL_DEFAULTS.height,
      OPTICAL_LIMITS.height.min,
      OPTICAL_LIMITS.height.max
    ),
    frosted: clampNumber(
      merged.frosted,
      OPTICAL_DEFAULTS.frosted,
      OPTICAL_LIMITS.frosted.min,
      OPTICAL_LIMITS.frosted.max
    ),
    fusionDistance:
      typeof merged.fusionDistance === 'number' && !Number.isNaN(merged.fusionDistance)
        ? Math.max(10, Math.min(200, merged.fusionDistance))
        : OPTICAL_DEFAULTS.fusionDistance || DEFAULT_FUSION_DISTANCE,
    dpr:
      typeof merged.dpr === 'number' && merged.dpr > 0
        ? clampNumber(merged.dpr, 1, OPTICAL_LIMITS.dpr.min, OPTICAL_LIMITS.dpr.max)
        : 0,
    domCachePad: clampNumber(
      merged.domCachePad,
      OPTICAL_DEFAULTS.domCachePad,
      OPTICAL_LIMITS.domCachePad.min,
      OPTICAL_LIMITS.domCachePad.max
    )
  };
}
