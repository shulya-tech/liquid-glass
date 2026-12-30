/**
 * Vue 3 Adapter for Liquid Glass UI (Component + v-liquid-glass Directive)
 */
import { defineComponent, h, ref, onMounted, onBeforeUnmount, watch, type App, type Directive } from 'vue';
import { LiquidGlassController, OPTICAL_DEFAULTS } from './core';
import type { LiquidGlassOptions } from './core';

type VueGlassElement = HTMLElement & { __liquidGlass?: LiquidGlassController };

export const vLiquidGlass: Directive<VueGlassElement, LiquidGlassOptions | undefined> = {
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

export const LiquidGlass = defineComponent({
  name: 'LiquidGlass',
  props: {
    rim: { type: Number, default: OPTICAL_DEFAULTS.rim },
    ior: { type: Number, default: OPTICAL_DEFAULTS.ior },
    height: { type: Number, default: OPTICAL_DEFAULTS.height },
    frosted: { type: Number, default: OPTICAL_DEFAULTS.frosted },
    fusionDistance: { type: Number, default: OPTICAL_DEFAULTS.fusionDistance },
    zIndex: { type: Number, default: undefined },
    enabled: { type: Boolean, default: true },
    dpr: { type: Number, default: OPTICAL_DEFAULTS.dpr },
    domCachePad: { type: Number, default: OPTICAL_DEFAULTS.domCachePad },
    tag: { type: String, default: 'div' }
  },
  setup(props, { slots, attrs }) {
    const rootRef = ref<HTMLElement | null>(null);
    let controller: LiquidGlassController | null = null;

    const getOpts = (): LiquidGlassOptions => ({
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

    return () =>
      h(
        props.tag,
        {
          ref: rootRef,
          ...attrs
        },
        slots.default ? slots.default() : undefined
      );
  }
});

export const LiquidGlassPlugin = {
  install(app: App) {
    app.component('LiquidGlass', LiquidGlass);
    app.directive('liquid-glass', vLiquidGlass);
  }
};

export {
  LiquidGlassController,
  createLiquidGlass,
  autoMount,
  OPTICAL_DEFAULTS,
  OPTICAL_LIMITS,
  scheduleStageRedraw,
  redrawStageNow,
  setUseWebGL,
  isWebGLActive
} from './core';
export type { LiquidGlassOptions, OpticalOptions } from './core';
export default LiquidGlass;
