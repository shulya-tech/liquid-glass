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
  LiquidGlassController: () => import_core2.LiquidGlassController,
  OPTICAL_DEFAULTS: () => import_core2.OPTICAL_DEFAULTS,
  OPTICAL_LIMITS: () => import_core2.OPTICAL_LIMITS,
  autoMount: () => import_core2.autoMount,
  createLiquidGlass: () => import_core2.createLiquidGlass,
  default: () => stdin_default,
  isWebGLActive: () => import_core2.isWebGLActive,
  liquidGlass: () => liquidGlass,
  redrawStageNow: () => import_core2.redrawStageNow,
  scheduleStageRedraw: () => import_core2.scheduleStageRedraw,
  setUseWebGL: () => import_core2.setUseWebGL
});
module.exports = __toCommonJS(stdin_exports);
var import_core = require("./core.cjs");
var import_core2 = require("./core.cjs");
function liquidGlass(node, options = {}) {
  const controller = new import_core.LiquidGlassController(node, options);
  return {
    update(newOptions = {}) {
      controller.update(newOptions);
    },
    destroy() {
      controller.destroy();
    }
  };
}
var stdin_default = liquidGlass;
