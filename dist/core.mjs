import {
  OPTICAL_DEFAULTS,
  OPTICAL_LIMITS,
  LAYER_ROLE_PRESETS,
  DEFAULT_FUSION_DISTANCE,
  DEFAULT_DOM_CACHE_PAD,
  normalizeOptions
} from "./core/options.mjs";
import {
  sampleTable,
  evalRoundedRect,
  evalCircle,
  blendSurfaces
} from "./core/math.mjs";
import {
  buildElementLUT,
  buildOpticalMapURI
} from "./canvas2d/lut.mjs";
import {
  renderFusedCluster
} from "./canvas2d/cluster.mjs";
import {
  LiquidGlassController,
  createLiquidGlass,
  autoMount,
  DEFAULT_SHADOW
} from "./core/controller.mjs";
import {
  scheduleStageRedraw,
  redrawStageNow,
  setUseWebGL,
  isWebGLActive,
  getStageStats
} from "./core/stage.mjs";
import { WebGLGlassRenderer } from "./webgl/renderer.mjs";
import { _T0, _T1, _T2, _T3, _T4 } from "./tables.mjs";
export {
  DEFAULT_DOM_CACHE_PAD,
  DEFAULT_FUSION_DISTANCE,
  DEFAULT_SHADOW,
  LAYER_ROLE_PRESETS,
  LiquidGlassController,
  OPTICAL_DEFAULTS,
  OPTICAL_LIMITS,
  WebGLGlassRenderer,
  _T0,
  _T1,
  _T2,
  _T3,
  _T4,
  autoMount,
  blendSurfaces,
  buildElementLUT,
  buildOpticalMapURI,
  createLiquidGlass,
  evalCircle,
  evalRoundedRect,
  getStageStats,
  isWebGLActive,
  normalizeOptions,
  redrawStageNow,
  renderFusedCluster,
  sampleTable,
  scheduleStageRedraw,
  setUseWebGL
};
