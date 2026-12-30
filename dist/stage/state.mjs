import { DEFAULT_DOM_CACHE_PAD } from "../core/options.mjs";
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
    activeDomPadY: DEFAULT_DOM_CACHE_PAD,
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
export {
  controllerRegistry,
  getStageStats,
  stageState
};
