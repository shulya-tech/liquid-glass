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
  attachGlobalStageListeners: () => import_orchestrator.attachGlobalStageListeners,
  cleanupControllerProxies: () => import_proxies.cleanupControllerProxies,
  controllerRegistry: () => import_state.controllerRegistry,
  getStageStats: () => import_state.getStageStats,
  isWebGLActive: () => import_layers.isWebGLActive,
  observeControllerVisibility: () => import_orchestrator.observeControllerVisibility,
  redrawStageNow: () => import_orchestrator.redrawStageNow,
  scheduleStageRedraw: () => import_orchestrator.scheduleStageRedraw,
  setUseWebGL: () => import_orchestrator.setUseWebGL,
  unobserveControllerVisibility: () => import_orchestrator.unobserveControllerVisibility
});
module.exports = __toCommonJS(stdin_exports);
var import_state = require("../stage/state.cjs");
var import_proxies = require("../stage/proxies.cjs");
var import_layers = require("../stage/layers.cjs");
var import_orchestrator = require("../stage/orchestrator.cjs");
