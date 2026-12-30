/**
 * Svelte Adapter for Liquid Glass UI (use:liquidGlass Action + Helper)
 */
import { LiquidGlassController } from './core';
import type { LiquidGlassOptions } from './core';

export interface SvelteActionReturn<T> {
  update?: (newOptions?: T) => void;
  destroy?: () => void;
}

export function liquidGlass(
  node: HTMLElement,
  options: LiquidGlassOptions = {}
): SvelteActionReturn<LiquidGlassOptions> {
  const controller = new LiquidGlassController(node, options);

  return {
    update(newOptions: LiquidGlassOptions = {}) {
      controller.update(newOptions);
    },
    destroy() {
      controller.destroy();
    }
  };
}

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
export default liquidGlass;
