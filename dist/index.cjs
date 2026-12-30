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
  DEFAULT_DOM_CACHE_PAD: () => import_core.DEFAULT_DOM_CACHE_PAD,
  DEFAULT_FUSION_DISTANCE: () => import_core.DEFAULT_FUSION_DISTANCE,
  LAYER_ROLE_PRESETS: () => import_core.LAYER_ROLE_PRESETS,
  LiquidGlassController: () => import_core.LiquidGlassController,
  OPTICAL_DEFAULTS: () => import_core.OPTICAL_DEFAULTS,
  OPTICAL_LIMITS: () => import_core.OPTICAL_LIMITS,
  WebGLGlassRenderer: () => import_webgl.WebGLGlassRenderer,
  _T0: () => import_tables._T0,
  _T1: () => import_tables._T1,
  _T2: () => import_tables._T2,
  _T3: () => import_tables._T3,
  _T4: () => import_tables._T4,
  autoMount: () => import_core.autoMount,
  blendSurfaces: () => import_core.blendSurfaces,
  buildElementLUT: () => import_core.buildElementLUT,
  buildOpticalMapURI: () => import_core.buildOpticalMapURI,
  createLiquidGlass: () => import_core.createLiquidGlass,
  getStageStats: () => import_core.getStageStats,
  isWebGLActive: () => import_core.isWebGLActive,
  normalizeOptions: () => import_core.normalizeOptions,
  redrawStageNow: () => import_core.redrawStageNow,
  renderFusedCluster: () => import_core.renderFusedCluster,
  sampleTable: () => import_core.sampleTable,
  scheduleStageRedraw: () => import_core.scheduleStageRedraw,
  setUseWebGL: () => import_core.setUseWebGL
});
module.exports = __toCommonJS(stdin_exports);
var import_core = require("./core.cjs");
var import_webgl = require("./webgl.cjs");
var import_tables = require("./tables.cjs");
