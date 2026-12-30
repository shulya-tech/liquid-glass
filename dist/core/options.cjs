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
  DEFAULT_DOM_CACHE_PAD: () => DEFAULT_DOM_CACHE_PAD,
  DEFAULT_FUSION_DISTANCE: () => DEFAULT_FUSION_DISTANCE,
  LAYER_ROLE_PRESETS: () => LAYER_ROLE_PRESETS,
  OPTICAL_DEFAULTS: () => OPTICAL_DEFAULTS,
  OPTICAL_LIMITS: () => OPTICAL_LIMITS,
  clampNumber: () => clampNumber,
  normalizeOptions: () => normalizeOptions
});
module.exports = __toCommonJS(stdin_exports);
const DEFAULT_FUSION_DISTANCE = 88;
const DEFAULT_DOM_CACHE_PAD = 200;
const OPTICAL_DEFAULTS = Object.freeze({
  rim: 16,
  ior: 1.46,
  height: 18,
  frosted: 0,
  fusionDistance: 88,
  dpr: 0,
  domCachePad: 200
});
const OPTICAL_LIMITS = Object.freeze({
  rim: Object.freeze({ min: 4, max: 48 }),
  ior: Object.freeze({ min: 1.05, max: 2.2 }),
  height: Object.freeze({ min: 2, max: 50 }),
  frosted: Object.freeze({ min: 0, max: 32 }),
  dpr: Object.freeze({ min: 0.5, max: 3 }),
  domCachePad: Object.freeze({ min: 0, max: 1200 })
});
const LAYER_ROLE_PRESETS = Object.freeze({
  surface: Object.freeze({ zIndex: 20, domCachePad: 200, frosted: 0, layerRole: "surface" }),
  floating: Object.freeze({ zIndex: 50, domCachePad: 200, frosted: 8, layerRole: "floating" }),
  overlay: Object.freeze({ zIndex: 80, domCachePad: 200, frosted: 12, layerRole: "overlay" })
});
function clampNumber(val, fallback, min, max) {
  const num = typeof val === "number" && !Number.isNaN(val) ? val : fallback;
  return Math.max(min, Math.min(max, num));
}
function normalizeOptions(options = {}) {
  const rolePreset = options.layerRole ? LAYER_ROLE_PRESETS[options.layerRole] : void 0;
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
    fusionDistance: typeof merged.fusionDistance === "number" && !Number.isNaN(merged.fusionDistance) ? Math.max(10, Math.min(200, merged.fusionDistance)) : OPTICAL_DEFAULTS.fusionDistance || DEFAULT_FUSION_DISTANCE,
    dpr: typeof merged.dpr === "number" && merged.dpr > 0 ? clampNumber(merged.dpr, 1, OPTICAL_LIMITS.dpr.min, OPTICAL_LIMITS.dpr.max) : 0,
    domCachePad: clampNumber(
      merged.domCachePad,
      OPTICAL_DEFAULTS.domCachePad,
      OPTICAL_LIMITS.domCachePad.min,
      OPTICAL_LIMITS.domCachePad.max
    )
  };
}
