import { controllerRegistry, getStageStats } from "../stage/state.mjs";
import { cleanupControllerProxies } from "../stage/proxies.mjs";
import { isWebGLActive } from "../stage/layers.mjs";
import {
  setUseWebGL,
  observeControllerVisibility,
  unobserveControllerVisibility,
  scheduleStageRedraw,
  redrawStageNow,
  attachGlobalStageListeners
} from "../stage/orchestrator.mjs";
export {
  attachGlobalStageListeners,
  cleanupControllerProxies,
  controllerRegistry,
  getStageStats,
  isWebGLActive,
  observeControllerVisibility,
  redrawStageNow,
  scheduleStageRedraw,
  setUseWebGL,
  unobserveControllerVisibility
};
