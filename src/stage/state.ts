/**
 * Shared Stage State & Headless Metrics
 * Uses a global singleton so multiple sub-path entry points always share one scene graph.
 */

import { DEFAULT_DOM_CACHE_PAD } from '../core/options';
import type { ClusterBox, LiquidGlassControllerLike } from '../core/types';
import type { WebGLGlassRenderer } from '../webgl/renderer';

export interface ZLayerEntry {
  canvas: HTMLCanvasElement;
  renderer: WebGLGlassRenderer | null;
  _anchors?: Array<{ ctrl: LiquidGlassControllerLike | null; left: number; top: number }>;
}

export interface ProxyEntry {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  parent?: HTMLElement;
  el?: HTMLElement;
  _sLeft?: string;
  _sTop?: string;
  _sW?: string;
  _sH?: string;
}

export interface OffscreenLayerEntry {
  canvas: HTMLCanvasElement;
  renderer: WebGLGlassRenderer;
}

export interface StageStats {
  controllerCount: number;
  zLayerCount: number;
  activeProxyCount: number;
  activeDomPadY: number;
  domCacheDirty: boolean;
  stageDirty: boolean;
}

export interface StageState {
  controllerRegistry: Set<LiquidGlassControllerLike>;
  stageCanvas: HTMLCanvasElement | null;
  stageCtx: CanvasRenderingContext2D | null;
  domCacheCanvas: HTMLCanvasElement | null;
  domCacheCtx: CanvasRenderingContext2D | null;
  domBelowCanvas: HTMLCanvasElement | null;
  domBelowCtx: CanvasRenderingContext2D | null;
  layeredStageCanvas: HTMLCanvasElement | null;
  layeredStageCtx: CanvasRenderingContext2D | null;
  activeDomPadY: number;
  domCacheDirty: boolean;
  domCacheHasContent: boolean;
  domBelowHasContent: boolean;
  domCacheScrollY: number;
  lastScrollEventTime: number;
  zLayers: Map<number, ZLayerEntry>;
  activeFusedPairs: Set<string>;
  activeClusterBoxes: ClusterBox[];
  rafScheduled: boolean;
  rafId: number;
  stageDirty: boolean;
  listenersAttached: boolean;
  animationWindowUntil: number;
  activeTransitionCount: number;
  cachedBodyBg: string;
  cachedBodyBgClean: string;
  offscreenParentLayer: OffscreenLayerEntry | null;
  parentProxies: Map<LiquidGlassControllerLike, ProxyEntry>;
  selfProxies: Map<LiquidGlassControllerLike, ProxyEntry>;
  activeScrollContainers: Map<HTMLElement, number>;
  cachedUserBgCanvas: HTMLCanvasElement | null;
  lastRenderScrollX: number;
  lastRenderScrollY: number;
  viewportObserver: IntersectionObserver | null;
}

const GLOBAL_KEY = '__shulyaLiquidGlassStageState__';

function createInitialState(): StageState {
  return {
    controllerRegistry: new Set(),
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
    zLayers: new Map(),
    activeFusedPairs: new Set(),
    activeClusterBoxes: [],
    rafScheduled: false,
    rafId: 0,
    stageDirty: true,
    listenersAttached: false,
    animationWindowUntil: 0,
    activeTransitionCount: 0,
    cachedBodyBg: '',
    cachedBodyBgClean: 'transparent',
    offscreenParentLayer: null,
    parentProxies: new Map(),
    selfProxies: new Map(),
    activeScrollContainers: new Map(),
    cachedUserBgCanvas: null,
    lastRenderScrollX: 0,
    lastRenderScrollY: 0,
    viewportObserver: null
  };
}

export const stageState: StageState = (() => {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = createInitialState();
  }
  return g[GLOBAL_KEY] as StageState;
})();

export const controllerRegistry = stageState.controllerRegistry;

export function getStageStats(): StageStats {
  return {
    controllerCount: stageState.controllerRegistry.size,
    zLayerCount: stageState.zLayers.size,
    activeProxyCount: stageState.parentProxies.size + stageState.selfProxies.size,
    activeDomPadY: stageState.activeDomPadY,
    domCacheDirty: stageState.domCacheDirty,
    stageDirty: stageState.stageDirty
  };
}
