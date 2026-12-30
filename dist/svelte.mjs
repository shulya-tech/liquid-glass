import { LiquidGlassController } from "./core.mjs";
function liquidGlass(node, options = {}) {
  const controller = new LiquidGlassController(node, options);
  return {
    update(newOptions = {}) {
      controller.update(newOptions);
    },
    destroy() {
      controller.destroy();
    }
  };
}
import {
  LiquidGlassController as LiquidGlassController2,
  createLiquidGlass,
  autoMount,
  OPTICAL_DEFAULTS,
  OPTICAL_LIMITS,
  scheduleStageRedraw,
  redrawStageNow,
  setUseWebGL,
  isWebGLActive
} from "./core.mjs";
var stdin_default = liquidGlass;
export {
  LiquidGlassController2 as LiquidGlassController,
  OPTICAL_DEFAULTS,
  OPTICAL_LIMITS,
  autoMount,
  createLiquidGlass,
  stdin_default as default,
  isWebGLActive,
  liquidGlass,
  redrawStageNow,
  scheduleStageRedraw,
  setUseWebGL
};
