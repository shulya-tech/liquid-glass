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
  controllerRegistry: () => controllerRegistry,
  getStageStats: () => getStageStats,
  stageState: () => stageState
});
module.exports = __toCommonJS(stdin_exports);
var import_options = require("../core/options.cjs");
const GLOBAL_KEY = "__shulyaLiquidGlassStageState__";
function createInitialState() {
  return {
    controllerRegistry: /* @__PURE__ */ new Set(),
    stageCanvas: null,
    stageCtx: null,
    domCacheCanvas: null,
    domCacheCtx: null,
    domBelowCanvas: null,
    domBelowCtx: null,
    layeredStageCanvas: null,
    layeredStageCtx: null,
    activeDomPadY: import_options.DEFAULT_DOM_CACHE_PAD,
    domCacheDirty: true,
    domCacheHasContent: false,
    domBelowHasContent: false,
    domCacheScrollY: 0,
    lastScrollEventTime: 0,
    zLayers: /* @__PURE__ */ new Map(),
    activeFusedPairs: /* @__PURE__ */ new Set(),
    activeClusterBoxes: [],
    rafScheduled: false,
    rafId: 0,
    stageDirty: true,
    listenersAttached: false,
    animationWindowUntil: 0,
    activeTransitionCount: 0,
    cachedBodyBg: "",
    cachedBodyBgClean: "transparent",
    offscreenParentLayer: null,
    parentProxies: /* @__PURE__ */ new Map(),
    selfProxies: /* @__PURE__ */ new Map(),
    activeScrollContainers: /* @__PURE__ */ new Map(),
    cachedUserBgCanvas: null,
    lastRenderScrollX: 0,
    lastRenderScrollY: 0,
    viewportObserver: null
  };
}
const stageState = (() => {
  const g = globalThis;
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = createInitialState();
  }
  return g[GLOBAL_KEY];
})();
const controllerRegistry = stageState.controllerRegistry;
function getStageStats() {
  return {
    controllerCount: stageState.controllerRegistry.size,
    zLayerCount: stageState.zLayers.size,
    activeProxyCount: stageState.parentProxies.size + stageState.selfProxies.size,
    activeDomPadY: stageState.activeDomPadY,
    domCacheDirty: stageState.domCacheDirty,
    stageDirty: stageState.stageDirty
  };
}
