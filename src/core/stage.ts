export { controllerRegistry, getStageStats, type StageStats } from '../stage/state';
export { cleanupControllerProxies } from '../stage/proxies';
export { isWebGLActive } from '../stage/layers';
export {
  setUseWebGL,
  observeControllerVisibility,
  unobserveControllerVisibility,
  scheduleStageRedraw,
  redrawStageNow,
  attachGlobalStageListeners
} from '../stage/orchestrator';
