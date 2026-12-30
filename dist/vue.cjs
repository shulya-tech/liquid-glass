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
  LiquidGlass: () => LiquidGlass,
  LiquidGlassController: () => import_core2.LiquidGlassController,
  LiquidGlassPlugin: () => LiquidGlassPlugin,
  OPTICAL_DEFAULTS: () => import_core2.OPTICAL_DEFAULTS,
  OPTICAL_LIMITS: () => import_core2.OPTICAL_LIMITS,
  autoMount: () => import_core2.autoMount,
  createLiquidGlass: () => import_core2.createLiquidGlass,
  default: () => stdin_default,
  isWebGLActive: () => import_core2.isWebGLActive,
  redrawStageNow: () => import_core2.redrawStageNow,
  scheduleStageRedraw: () => import_core2.scheduleStageRedraw,
  setUseWebGL: () => import_core2.setUseWebGL,
  vLiquidGlass: () => vLiquidGlass
});
module.exports = __toCommonJS(stdin_exports);
var import_vue = require("vue");
var import_core = require("./core.cjs");
var import_core2 = require("./core.cjs");
const vLiquidGlass = {
  mounted(el, binding) {
    el.__liquidGlass = new import_core.LiquidGlassController(el, binding.value || {});
  },
  updated(el, binding) {
    if (el.__liquidGlass) {
      el.__liquidGlass.update(binding.value || {});
    }
  },
  unmounted(el) {
    if (el.__liquidGlass) {
      el.__liquidGlass.destroy();
      delete el.__liquidGlass;
    }
  }
};
const LiquidGlass = (0, import_vue.defineComponent)({
  name: "LiquidGlass",
  props: {
    rim: { type: Number, default: import_core.OPTICAL_DEFAULTS.rim },
    ior: { type: Number, default: import_core.OPTICAL_DEFAULTS.ior },
    height: { type: Number, default: import_core.OPTICAL_DEFAULTS.height },
    frosted: { type: Number, default: import_core.OPTICAL_DEFAULTS.frosted },
    fusionDistance: { type: Number, default: import_core.OPTICAL_DEFAULTS.fusionDistance },
    zIndex: { type: Number, default: void 0 },
    enabled: { type: Boolean, default: true },
    dpr: { type: Number, default: import_core.OPTICAL_DEFAULTS.dpr },
    domCachePad: { type: Number, default: import_core.OPTICAL_DEFAULTS.domCachePad },
    tag: { type: String, default: "div" }
  },
  setup(props, { slots, attrs }) {
    const rootRef = (0, import_vue.ref)(null);
    let controller = null;
    const getOpts = () => ({
      rim: props.rim,
      ior: props.ior,
      height: props.height,
      frosted: props.frosted,
      fusionDistance: props.fusionDistance,
      zIndex: props.zIndex,
      enabled: props.enabled,
      dpr: props.dpr,
      domCachePad: props.domCachePad
    });
    (0, import_vue.onMounted)(() => {
      if (rootRef.value) {
        controller = new import_core.LiquidGlassController(rootRef.value, getOpts());
      }
    });
    (0, import_vue.watch)(
      () => [
        props.rim,
        props.ior,
        props.height,
        props.frosted,
        props.fusionDistance,
        props.zIndex,
        props.enabled,
        props.dpr,
        props.domCachePad
      ],
      () => {
        if (controller) {
          controller.update(getOpts());
        }
      }
    );
    (0, import_vue.onBeforeUnmount)(() => {
      if (controller) {
        controller.destroy();
        controller = null;
      }
    });
    return () => (0, import_vue.h)(
      props.tag,
      {
        ref: rootRef,
        ...attrs
      },
      slots.default ? slots.default() : void 0
    );
  }
});
const LiquidGlassPlugin = {
  install(app) {
    app.component("LiquidGlass", LiquidGlass);
    app.directive("liquid-glass", vLiquidGlass);
  }
};
var stdin_default = LiquidGlass;
