/**
 * Universal DOM Controller: turns any HTMLElement into an interactive Liquid Glass surface
 */

import { normalizeOptions } from './options';
import { parseCssRgba, areRectsTouching } from './dom';
import type {
  GlassShape,
  LiquidGlassControllerLike,
  LiquidGlassOptions,
  OpticalOptions,
  RectBounds,
  RgbaTuple
} from './types';
import {
  controllerRegistry,
  scheduleStageRedraw,
  attachGlobalStageListeners,
  observeControllerVisibility,
  unobserveControllerVisibility,
  cleanupControllerProxies
} from './stage';

let ctrlCounter = 0;

export const DEFAULT_SHADOW =
  '0 14px 28px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(0, 0, 0, 0.06)';

export type ManagedGlassElement = HTMLElement & { _lgController?: LiquidGlassController };

export class LiquidGlassController implements LiquidGlassControllerLike {
  public _id: number;
  public element: ManagedGlassElement | null;
  public options: OpticalOptions & {
    zIndex?: number | 'auto';
    enabled: boolean;
    borderRadius?: number | null;
  };
  public enabled: boolean;

  public _canvas: HTMLCanvasElement | null = null;
  public _ctx: CanvasRenderingContext2D | null = null;
  public _lensImg: ImageData | null = null;
  public _lut: LiquidGlassControllerLike['_lut'] = null;
  public _ro: ResizeObserver | null = null;
  public _mo: MutationObserver | null = null;
  public _tint: RgbaTuple = [15, 23, 42, 0.35];
  public _savedBg = '';
  public _savedShadow = '';
  public _cachedZIndex = 50;
  public _cachedRadius: number | undefined = undefined;
  public _mounted = false;
  public _fused = false;
  public _rect: RectBounds | null = null;
  public _rectDirty = true;
  public _isManualPos = false;
  public _inViewport = true;
  public _scrollContainer: HTMLElement | null = null;
  public _clipAncestors: HTMLElement[] | null = null;

  constructor(element: HTMLElement | null, options: LiquidGlassOptions = {}) {
    this._id = ++ctrlCounter;
    this.element = element as ManagedGlassElement | null;
    this.options = {
      ...normalizeOptions(options),
      zIndex: options.zIndex,
      enabled: options.enabled !== undefined ? Boolean(options.enabled) : true,
      borderRadius: options.borderRadius
    };
    this.enabled = this.options.enabled;
    this._init();
  }

  _computeZIndex(): number {
    if (!this.element || typeof window === 'undefined') return 20;
    if (this.options && typeof this.options.zIndex === 'number') {
      return this.options.zIndex;
    }
    const directAttrZ = parseInt(this.element.getAttribute('data-lg-z-index') || '', 10);
    if (!Number.isNaN(directAttrZ)) return directAttrZ;

    let curr: HTMLElement | null = this.element;
    while (curr && curr !== document.body && curr !== document.documentElement) {
      if (curr.getAttribute) {
        const attrZ = parseInt(curr.getAttribute('data-lg-z-index') || '', 10);
        if (!Number.isNaN(attrZ)) return attrZ;
      }
      const inlineZ = curr.style && curr.style.zIndex ? parseInt(curr.style.zIndex, 10) : NaN;
      if (!Number.isNaN(inlineZ) && inlineZ > 0) return inlineZ;
      curr = curr.parentElement;
    }

    if (this._cachedZIndex !== undefined) return this._cachedZIndex;
    const compZ = parseInt(window.getComputedStyle(this.element).zIndex, 10);
    if (!Number.isNaN(compZ) && compZ > 0) return compZ;

    return 20;
  }

  private _init(): void {
    if (!this.element || typeof document === 'undefined') return;

    this._cachedZIndex = this._computeZIndex();

    if (!this.element.style.position) {
      const computed = window.getComputedStyle(this.element);
      if (computed.position === 'static') {
        this.element.style.position = 'relative';
      }
    }
    if (!this.element.style.isolation) {
      this.element.style.isolation = 'isolate';
    }

    const computed = window.getComputedStyle(this.element);
    const attrTint = this.element.getAttribute('data-lg-tint');
    this._savedBg = attrTint || this.element.style.backgroundColor || computed.backgroundColor;
    this._tint = parseCssRgba(this._savedBg);
    this.element.style.backgroundColor = 'transparent';

    const existingShadow = this.element.style.boxShadow || computed.boxShadow;
    this._savedShadow = existingShadow || 'none';
    this.element.style.boxShadow = 'none';

    this.element._lgController = this;
    this._rect = null;
    this._rectDirty = true;
    this._inViewport = true;

    controllerRegistry.add(this);
    attachGlobalStageListeners();
    observeControllerVisibility(this);

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => {
        this._cachedZIndex = this._computeZIndex();
        this._cachedRadius = undefined;
        this._rectDirty = true;
        if (this._inViewport !== false) scheduleStageRedraw();
      });
      this._ro.observe(this.element);
    }

    if (typeof MutationObserver !== 'undefined') {
      if (this.element.style.backgroundColor && this.element.style.backgroundColor !== 'transparent') {
        this._savedBg = this.element.style.backgroundColor;
        this._tint = parseCssRgba(this._savedBg);
        this.element.style.backgroundColor = 'transparent';
      }
      this._mo = new MutationObserver(() => {
        this._cachedZIndex = this._computeZIndex();
        if (this.element) {
          const newAttrTint = this.element.getAttribute('data-lg-tint');
          if (newAttrTint) {
            this._savedBg = newAttrTint;
            this._tint = parseCssRgba(newAttrTint);
          }
        }
        if (this._inViewport !== false) scheduleStageRedraw(false);
      });
      this._mo.observe(this.element, {
        attributes: true,
        attributeFilter: ['data-lg-tint', 'data-lg-z-index', 'data-lg-shape', 'class']
      });
    }

    this._mounted = true;
    scheduleStageRedraw(true);
  }

  _ensureFallbackCanvas(): boolean {
    if (this._canvas && this._ctx) return true;
    if (!this.element || typeof document === 'undefined') return false;
    this.element.style.overflow = 'hidden';
    const canvas = document.createElement('canvas');
    canvas.className = 'lg-lens-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: -1;
      border-radius: inherit;
      display: block;
      visibility: visible;
    `;
    this.element.insertBefore(canvas, this.element.firstChild);
    this._canvas = canvas;
    this._ctx = canvas.getContext('2d');
    return Boolean(this._ctx);
  }

  getRect(): RectBounds | null {
    if (this._isManualPos && this._rect) {
      return this._rect;
    }
    if (this._rect && !this._rectDirty) {
      return this._rect;
    }
    if (!this.element) return null;
    const domRect = this.element.getBoundingClientRect();
    this._rect = {
      left: domRect.left,
      top: domRect.top,
      width: domRect.width,
      height: domRect.height,
      right: domRect.right,
      bottom: domRect.bottom
    };
    this._rectDirty = false;
    return this._rect;
  }

  _getRect(): RectBounds {
    return (
      this.getRect() || {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        width: 0,
        height: 0
      }
    );
  }

  invalidateRect(): void {
    if (!this._isManualPos) {
      this._rectDirty = true;
    }
  }

  setRectPosition(x: number, y: number): void {
    this._isManualPos = true;
    if (!this._rect) {
      this.getRect();
    }
    if (this._rect) {
      this._rect.left = x;
      this._rect.top = y;
      this._rect.right = x + this._rect.width;
      this._rect.bottom = y + this._rect.height;
    }
  }

  clearManualPosition(): void {
    this._isManualPos = false;
    this._rectDirty = true;
  }

  setZIndex(z: number): void {
    this._cachedZIndex = z;
    if (this.element && this.element.style.zIndex !== String(z)) {
      this.element.style.zIndex = String(z);
    }
  }

  _getRadius(): number {
    if (!this.element) return 0;
    if (typeof this.options.borderRadius === 'number') return this.options.borderRadius;
    const inlineRad = parseFloat(this.element.style.borderRadius);
    if (!Number.isNaN(inlineRad)) return inlineRad;
    if (this._cachedRadius !== undefined) return this._cachedRadius;
    const computed = window.getComputedStyle(this.element);
    this._cachedRadius = parseFloat(computed.borderRadius) || 0;
    return this._cachedRadius;
  }

  _getShape(): GlassShape {
    if (!this.element) return 'rect';
    const attrShape = this.element.getAttribute('data-lg-shape');
    if (attrShape === 'circle' || attrShape === 'rect') return attrShape;
    const rad = this._getRadius();
    const r = this.getRect();
    if (r && Math.abs(r.width - r.height) < 1.0 && Math.abs(rad - r.width * 0.5) < 1.0) {
      return 'circle';
    }
    return 'rect';
  }

  _getTint(): RgbaTuple | null {
    return this._tint;
  }

  isTouchingAny(threshold = 40): boolean {
    if (!this.element) return false;
    const myZ = this._cachedZIndex || 20;
    const r1 = this.element.getBoundingClientRect();
    for (const other of controllerRegistry) {
      if (other === this || !other.element) continue;
      const otherZ = other._cachedZIndex || 20;
      if (myZ !== otherZ) continue;
      const r2 = other.element.getBoundingClientRect();
      if (areRectsTouching(r1, r2, threshold)) return true;
    }
    return false;
  }

  update(newOptions: LiquidGlassOptions = {}): void {
    const merged = normalizeOptions({ ...this.options, ...newOptions });
    let lutChanged = false;
    let changed = false;

    if (newOptions.enabled !== undefined && Boolean(newOptions.enabled) !== this.enabled) {
      this.enabled = Boolean(newOptions.enabled);
      if (this.element) {
        if (!this.enabled && this._savedBg) {
          this.element.style.backgroundColor = this._savedBg;
        } else if (this.enabled) {
          this.element.style.backgroundColor = 'transparent';
        }
        if (this._canvas) {
          this._canvas.style.display = this.enabled ? 'block' : 'none';
        }
      }
      changed = true;
    }

    if (newOptions.zIndex !== undefined && newOptions.zIndex !== this.options.zIndex) {
      this.options.zIndex = newOptions.zIndex;
      this._cachedZIndex = this._computeZIndex();
      changed = true;
    }

    const keys: Array<keyof OpticalOptions> = [
      'rim',
      'ior',
      'height',
      'frosted',
      'fusionDistance',
      'dpr',
      'domCachePad'
    ];
    for (const key of keys) {
      if (merged[key] !== this.options[key]) {
        this.options[key] = merged[key];
        changed = true;
        if (key === 'rim' || key === 'ior' || key === 'height' || key === 'dpr') {
          lutChanged = true;
        }
      }
    }

    if (lutChanged) {
      this._lut = null;
    }
    this._cachedZIndex = this._computeZIndex();
    this._rectDirty = true;
    this._cachedRadius = undefined;
    if (changed) {
      scheduleStageRedraw(true);
    }
  }

  refresh(): void {
    this._rectDirty = true;
    this._cachedRadius = undefined;
    this._cachedZIndex = this._computeZIndex();
    scheduleStageRedraw(true);
  }

  destroy(): void {
    unobserveControllerVisibility(this);
    cleanupControllerProxies(this);
    controllerRegistry.delete(this);
    if (this._ro) {
      this._ro.disconnect();
      this._ro = null;
    }
    if (this._mo) {
      this._mo.disconnect();
      this._mo = null;
    }
    if (this._canvas && this._canvas.parentNode) {
      this._canvas.parentNode.removeChild(this._canvas);
    }
    if (this.element && this._savedBg) {
      this.element.style.backgroundColor = this._savedBg;
    }
    if (this.element && this._savedShadow !== undefined) {
      this.element.style.boxShadow =
        this._savedShadow === DEFAULT_SHADOW ? '' : this._savedShadow;
    }
    if (this.element && this.element._lgController === this) {
      delete this.element._lgController;
    }
    this._mounted = false;
    scheduleStageRedraw();
  }
}

export function createLiquidGlass(
  target: string | HTMLElement | null,
  options: LiquidGlassOptions = {}
): LiquidGlassController {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  return new LiquidGlassController(el, options);
}

function readAttrOptions(el: Element, defaults: LiquidGlassOptions = {}): LiquidGlassOptions {
  const opts: Record<string, unknown> = { ...defaults };
  const map: Record<string, keyof LiquidGlassOptions> = {
    'data-lg-rim': 'rim',
    'data-lg-ior': 'ior',
    'data-lg-height': 'height',
    'data-lg-frosted': 'frosted',
    'data-lg-fusion-distance': 'fusionDistance',
    'data-lg-z-index': 'zIndex',
    'data-lg-dpr': 'dpr',
    'data-lg-dom-cache-pad': 'domCachePad'
  };
  for (const attr in map) {
    const val = el.getAttribute(attr);
    if (val !== null && val !== '') {
      const num = parseFloat(val);
      if (!Number.isNaN(num)) opts[map[attr]] = num;
    }
  }
  const enabledAttr = el.getAttribute('data-lg-enabled');
  if (enabledAttr === 'false') opts.enabled = false;
  else if (enabledAttr === 'true') opts.enabled = true;
  return opts as LiquidGlassOptions;
}

export function autoMount(
  selectorOrOptions: string | (LiquidGlassOptions & { selector?: string }) = '[data-liquid-glass], .liquid-glass',
  defaultOptions: LiquidGlassOptions = {}
): () => void {
  if (typeof document === 'undefined') return () => {};
  const selector =
    typeof selectorOrOptions === 'string'
      ? selectorOrOptions
      : selectorOrOptions.selector || '[data-liquid-glass], .liquid-glass';
  const baseOpts: LiquidGlassOptions =
    typeof selectorOrOptions === 'object' && selectorOrOptions !== null
      ? selectorOrOptions
      : defaultOptions;

  const mounted = new Set<LiquidGlassController>();

  const attachEl = (el: Element) => {
    const managed = el as ManagedGlassElement;
    if (!managed || managed.nodeType !== 1 || managed._lgController) return;
    const ctrl = new LiquidGlassController(managed, readAttrOptions(managed, baseOpts));
    mounted.add(ctrl);
  };

  const detachTree = (node: Node) => {
    const managed = node as ManagedGlassElement;
    if (!managed || managed.nodeType !== 1) return;
    if (managed._lgController && mounted.has(managed._lgController)) {
      mounted.delete(managed._lgController);
      managed._lgController.destroy();
    }
    if (managed.querySelectorAll) {
      const children = managed.querySelectorAll(selector);
      for (let i = 0; i < children.length; i++) {
        const c = children[i] as ManagedGlassElement;
        if (c._lgController && mounted.has(c._lgController)) {
          mounted.delete(c._lgController);
          c._lgController.destroy();
        }
      }
    }
  };

  const initial = document.querySelectorAll(selector);
  for (let i = 0; i < initial.length; i++) attachEl(initial[i]);

  let mo: MutationObserver | null = null;
  if (typeof MutationObserver !== 'undefined' && document.body) {
    mo = new MutationObserver((mutations) => {
      for (let m = 0; m < mutations.length; m++) {
        const mut = mutations[m];
        for (let i = 0; i < mut.addedNodes.length; i++) {
          const node = mut.addedNodes[i] as Element;
          if (node.nodeType !== 1) continue;
          if (node.matches && node.matches(selector)) attachEl(node);
          if (node.querySelectorAll) {
            const sub = node.querySelectorAll(selector);
            for (let j = 0; j < sub.length; j++) attachEl(sub[j]);
          }
        }
        for (let i = 0; i < mut.removedNodes.length; i++) {
          detachTree(mut.removedNodes[i]);
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  return () => {
    if (mo) mo.disconnect();
    for (const ctrl of mounted) ctrl.destroy();
    mounted.clear();
  };
}
