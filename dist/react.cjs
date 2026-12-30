var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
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
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var stdin_exports = {};
__export(stdin_exports, {
  LiquidGlass: () => LiquidGlass,
  LiquidGlassController: () => import_core2.LiquidGlassController,
  OPTICAL_DEFAULTS: () => import_core2.OPTICAL_DEFAULTS,
  OPTICAL_LIMITS: () => import_core2.OPTICAL_LIMITS,
  autoMount: () => import_core2.autoMount,
  createLiquidGlass: () => import_core2.createLiquidGlass,
  default: () => stdin_default,
  isWebGLActive: () => import_core2.isWebGLActive,
  redrawStageNow: () => import_core2.redrawStageNow,
  scheduleStageRedraw: () => import_core2.scheduleStageRedraw,
  setUseWebGL: () => import_core2.setUseWebGL,
  useLiquidGlass: () => useLiquidGlass
});
module.exports = __toCommonJS(stdin_exports);
var import_react = __toESM(require("react"));
var import_core = require("./core.cjs");
var import_core2 = require("./core.cjs");
function useLiquidGlass(options = {}) {
  const ref = (0, import_react.useRef)(null);
  const controllerRef = (0, import_react.useRef)(null);
  (0, import_react.useEffect)(() => {
    if (!ref.current) return;
    controllerRef.current = new import_core.LiquidGlassController(ref.current, options);
    return () => {
      if (controllerRef.current) {
        controllerRef.current.destroy();
        controllerRef.current = null;
      }
    };
  }, []);
  (0, import_react.useEffect)(() => {
    if (controllerRef.current) {
      controllerRef.current.update({
        rim: options.rim,
        ior: options.ior,
        height: options.height,
        frosted: options.frosted,
        fusionDistance: options.fusionDistance,
        zIndex: options.zIndex,
        enabled: options.enabled,
        dpr: options.dpr,
        domCachePad: options.domCachePad
      });
    }
  }, [
    options.rim,
    options.ior,
    options.height,
    options.frosted,
    options.fusionDistance,
    options.zIndex,
    options.enabled,
    options.dpr,
    options.domCachePad
  ]);
  return ref;
}
const LiquidGlass = (0, import_react.forwardRef)(function LiquidGlass2({
  rim = import_core.OPTICAL_DEFAULTS.rim,
  ior = import_core.OPTICAL_DEFAULTS.ior,
  height = import_core.OPTICAL_DEFAULTS.height,
  frosted = import_core.OPTICAL_DEFAULTS.frosted,
  fusionDistance,
  zIndex,
  enabled = true,
  dpr = import_core.OPTICAL_DEFAULTS.dpr,
  domCachePad = import_core.OPTICAL_DEFAULTS.domCachePad,
  as: Component = "div",
  style,
  className,
  children,
  ...rest
}, externalRef) {
  const internalRef = useLiquidGlass({
    rim,
    ior,
    height,
    frosted,
    fusionDistance,
    zIndex,
    enabled,
    dpr,
    domCachePad
  });
  const setRefs = (0, import_react.useCallback)(
    (node) => {
      internalRef.current = node;
      if (typeof externalRef === "function") {
        externalRef(node);
      } else if (externalRef) {
        externalRef.current = node;
      }
    },
    [externalRef, internalRef]
  );
  return import_react.default.createElement(
    Component,
    {
      ref: setRefs,
      className,
      style,
      ...rest
    },
    children
  );
});
var stdin_default = LiquidGlass;
