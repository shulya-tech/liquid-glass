var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var stdin_exports = {};
__export(stdin_exports, {
  DEFAULT_DOM_CACHE_PAD: () => import_options.DEFAULT_DOM_CACHE_PAD,
  DEFAULT_FUSION_DISTANCE: () => import_options.DEFAULT_FUSION_DISTANCE,
  DEFAULT_SHADOW: () => import_controller.DEFAULT_SHADOW,
  LAYER_ROLE_PRESETS: () => import_options.LAYER_ROLE_PRESETS,
  LiquidGlassController: () => import_controller.LiquidGlassController,
  OPTICAL_DEFAULTS: () => import_options.OPTICAL_DEFAULTS,
  OPTICAL_LIMITS: () => import_options.OPTICAL_LIMITS,
  WebGLGlassRenderer: () => import_renderer.WebGLGlassRenderer,
  _T0: () => import_tables._T0,
  _T1: () => import_tables._T1,
  _T2: () => import_tables._T2,
  _T3: () => import_tables._T3,
  _T4: () => import_tables._T4,
  autoMount: () => import_controller.autoMount,
  blendSurfaces: () => import_math.blendSurfaces,
  buildElementLUT: () => import_lut.buildElementLUT,
  buildOpticalMapURI: () => import_lut.buildOpticalMapURI,
  createLiquidGlass: () => import_controller.createLiquidGlass,
  evalCircle: () => import_math.evalCircle,
  evalRoundedRect: () => import_math.evalRoundedRect,
  getStageStats: () => import_stage.getStageStats,
  isWebGLActive: () => import_stage.isWebGLActive,
  normalizeOptions: () => import_options.normalizeOptions,
  redrawStageNow: () => import_stage.redrawStageNow,
  renderFusedCluster: () => import_cluster.renderFusedCluster,
  sampleTable: () => import_math.sampleTable,
  scheduleStageRedraw: () => import_stage.scheduleStageRedraw,
  setUseWebGL: () => import_stage.setUseWebGL
});
module.exports = __toCommonJS(stdin_exports);
var import_options = require("./core/options.cjs");
var import_math = require("./core/math.cjs");
var import_lut = require("./canvas2d/lut.cjs");
var import_cluster = require("./canvas2d/cluster.cjs");
var import_controller = require("./core/controller.cjs");
var import_stage = require("./core/stage.cjs");
var import_renderer = require("./webgl/renderer.cjs");
var import_tables = require("./tables.cjs");
