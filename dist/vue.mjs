import { defineComponent, h, ref, onMounted, onBeforeUnmount, watch } from "vue";
import { LiquidGlassController, OPTICAL_DEFAULTS } from "./core.mjs";
const vLiquidGlass = {
  mounted(el, binding) {
    el.__liquidGlass = new LiquidGlassController(el, binding.value || {});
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
const LiquidGlass = defineComponent({
  name: "LiquidGlass",
  props: {
    rim: { type: Number, default: OPTICAL_DEFAULTS.rim },
    ior: { type: Number, default: OPTICAL_DEFAULTS.ior },
    height: { type: Number, default: OPTICAL_DEFAULTS.height },
    frosted: { type: Number, default: OPTICAL_DEFAULTS.frosted },
    fusionDistance: { type: Number, default: OPTICAL_DEFAULTS.fusionDistance },
    zIndex: { type: Number, default: void 0 },
    enabled: { type: Boolean, default: true },
    dpr: { type: Number, default: OPTICAL_DEFAULTS.dpr },
    domCachePad: { type: Number, default: OPTICAL_DEFAULTS.domCachePad },
    tag: { type: String, default: "div" }
  },
  setup(props, { slots, attrs }) {
    const rootRef = ref(null);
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
    onMounted(() => {
      if (rootRef.value) {
        controller = new LiquidGlassController(rootRef.value, getOpts());
      }
    });
    watch(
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
    onBeforeUnmount(() => {
      if (controller) {
        controller.destroy();
        controller = null;
      }
    });
    return () => h(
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
import {
  LiquidGlassController as LiquidGlassController2,
  createLiquidGlass,
  autoMount,
  OPTICAL_DEFAULTS as OPTICAL_DEFAULTS2,
  OPTICAL_LIMITS,
  scheduleStageRedraw,
  redrawStageNow,
  setUseWebGL,
  isWebGLActive
} from "./core.mjs";
var stdin_default = LiquidGlass;
export {
  LiquidGlass,
  LiquidGlassController2 as LiquidGlassController,
  LiquidGlassPlugin,
  OPTICAL_DEFAULTS2 as OPTICAL_DEFAULTS,
  OPTICAL_LIMITS,
  autoMount,
  createLiquidGlass,
  stdin_default as default,
  isWebGLActive,
  redrawStageNow,
  scheduleStageRedraw,
  setUseWebGL,
  vLiquidGlass
};
