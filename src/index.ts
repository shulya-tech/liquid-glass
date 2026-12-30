export {
  LiquidGlassController,
  createLiquidGlass,
  autoMount,
  scheduleStageRedraw,
  redrawStageNow,
  OPTICAL_DEFAULTS,
  OPTICAL_LIMITS,
  LAYER_ROLE_PRESETS,
  DEFAULT_FUSION_DISTANCE,
  DEFAULT_DOM_CACHE_PAD,
  normalizeOptions,
  buildOpticalMapURI,
  buildElementLUT,
  renderFusedCluster,
  blendSurfaces,
  sampleTable,
  setUseWebGL,
  isWebGLActive,
  getStageStats
} from './core';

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
  LiquidGlassControllerLike,
  ElementLUT,
  ClusterBoxMetrics,
  ManagedGlassElement,
  StageStats
} from './core';

export { WebGLGlassRenderer } from './webgl';
export type { WebGLRenderCluster, WebGLRenderParams } from './webgl';

export { _T0, _T1, _T2, _T3, _T4 } from './tables';
