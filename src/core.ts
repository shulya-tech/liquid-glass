/**
 * Core Empirical Surface Engine Facade
 */

export {
  OPTICAL_DEFAULTS,
  OPTICAL_LIMITS,
  LAYER_ROLE_PRESETS,
  DEFAULT_FUSION_DISTANCE,
  DEFAULT_DOM_CACHE_PAD,
  normalizeOptions
} from './core/options';

export type {
  OpticalOptions,
  LiquidGlassOptions,
  GlassPreset,
  GlassLayerRole,
  GlassShape,
  RgbaTuple,
  ClusterBox,
  RectBounds,
  RenderElement,
  RenderCluster,
  LiquidGlassControllerLike
} from './core/types';

export {
  sampleTable,
  evalRoundedRect,
  evalCircle,
  blendSurfaces
} from './core/math';

export {
  buildElementLUT,
  buildOpticalMapURI,
  type ElementLUT
} from './canvas2d/lut';

export {
  renderFusedCluster,
  type ClusterBoxMetrics
} from './canvas2d/cluster';

export {
  LiquidGlassController,
  createLiquidGlass,
  autoMount,
  DEFAULT_SHADOW,
  type ManagedGlassElement
} from './core/controller';

export {
  scheduleStageRedraw,
  redrawStageNow,
  setUseWebGL,
  isWebGLActive,
  getStageStats,
  type StageStats
} from './core/stage';

export { WebGLGlassRenderer } from './webgl/renderer';

export { _T0, _T1, _T2, _T3, _T4 } from './tables';
