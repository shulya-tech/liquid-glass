/**
 * Universal DOM Controller: turns any HTMLElement into an interactive Liquid Glass surface
 * using Screen-Space WebGL or pure 2D Canvas + TypedArray LUT & Cluster Fusion fallback.
 */

const { normalizeOptions } = require('./options.cjs');
const { parseCssRgba, areRectsTouching } = require('./dom.cjs');
const { controllerRegistry,
  scheduleStageRedraw,
  attachGlobalStageListeners,
  observeControllerVisibility,
  unobserveControllerVisibility,
  cleanupControllerProxies } = require('./stage.cjs');

let ctrlCounter = 0;

const DEFAULT_SHADOW = exports.DEFAULT_SHADOW =
  '0 14px 28px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(0, 0, 0, 0.06)';

const LiquidGlassController = exports.LiquidGlassController = class LiquidGlassController {
  constructor(element, options = {}) {
    this._id = ++ctrlCounter;
    this.element = element;
    this.options = normalizeOptions(options);
    this.enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;

    this._canvas = null;
    this._ctx = null;
    this._lut = null;
    this._ro = null;
    this._mo = null;
    this._tint = [15, 23, 42, 0.35];
    this._savedBg = '';
    this._savedShadow = '';
    this._cachedZIndex = 50;
    this._mounted = false;
    this._fused = false;
    this._init();
  }

  _computeZIndex() {
    if (!this.element || typeof window === 'undefined') return 20;
    if (this.options && typeof this.options.zIndex === 'number') {
      return this.options.zIndex;
    }
    const directAttrZ = parseInt(this.element.getAttribute('data-lg-z-index'), 10);
    if (!isNaN(directAttrZ)) return directAttrZ;

    // Fast check: inspect inline styles and attributes up the tree (0ms, no style recalc!)
    let curr = this.element;
    while (curr && curr !== document.body && curr !== document.documentElement) {
      if (curr.getAttribute) {
        const attrZ = parseInt(curr.getAttribute('data-lg-z-index'), 10);
        if (!isNaN(attrZ)) return attrZ;
      }
      const inlineZ = curr.style && curr.style.zIndex ? parseInt(curr.style.zIndex, 10) : NaN;
      if (!isNaN(inlineZ) && inlineZ > 0) return inlineZ;
      curr = curr.parentElement;
    }

    if (this._cachedZIndex !== undefined) return this._cachedZIndex;
    const compZ = parseInt(window.getComputedStyle(this.element).zIndex, 10);
    if (!isNaN(compZ) && compZ > 0) return compZ;

    return 20;
  }

  _init() {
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

    // Read element's intended CSS background tint, then make CSS background transparent
    // so the individual canvas lens / fused cluster renders the refracted + tinted pixels directly!
    const computed = window.getComputedStyle(this.element);
    const attrTint = this.element.getAttribute('data-lg-tint');
    this._savedBg = attrTint || this.element.style.backgroundColor || computed.backgroundColor;
    this._tint = parseCssRgba(this._savedBg);
    this.element.style.backgroundColor = 'transparent';

    const existingShadow = this.element.style.boxShadow || computed.boxShadow;
    this._savedShadow = existingShadow || 'none';
    // In unified WebGL SDF shadow architecture, the GPU renders the exact Gaussian drop shadow
    // for all elements (both isolated and merged) seamlessly. DOM CSS box-shadow is always disabled.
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

  _ensureFallbackCanvas() {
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

  getRect() {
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

  invalidateRect() {
    if (!this._isManualPos) {
      this._rectDirty = true;
    }
  }

  setRectPosition(x, y) {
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

  clearManualPosition() {
    this._isManualPos = false;
    this._rectDirty = true;
  }

  setZIndex(z) {
    this._cachedZIndex = z;
    if (this.element && this.element.style.zIndex !== String(z)) {
      this.element.style.zIndex = String(z);
    }
  }

  _getRadius() {
    if (!this.element) return 0;
    const inlineRad = parseFloat(this.element.style.borderRadius);
    if (!Number.isNaN(inlineRad)) return inlineRad;
    if (this._cachedRadius !== undefined) return this._cachedRadius;
    const computed = window.getComputedStyle(this.element);
    this._cachedRadius = parseFloat(computed.borderRadius) || 0;
    return this._cachedRadius;
  }

  _getShape() {
    if (!this.element) return 'rect';
    const attrShape = this.element.getAttribute('data-lg-shape');
    if (attrShape) return attrShape;
    const rad = this._getRadius();
    const r = this.getRect();
    if (r && Math.abs(r.width - r.height) < 1.0 && Math.abs(rad - r.width * 0.5) < 1.0) {
      return 'circle';
    }
    return 'rect';
  }

  isTouchingAny(threshold = 40) {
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

  update(newOptions = {}) {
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

    for (const key of ['rim', 'ior', 'height', 'frosted', 'fusionDistance', 'dpr', 'domCachePad']) {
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

  refresh() {
    this._rectDirty = true;
    this._cachedRadius = undefined;
    this._cachedZIndex = this._computeZIndex();
    scheduleStageRedraw(true);
  }

  destroy() {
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

/**
 * Imperative helper to attach Liquid Glass to any DOM selector or HTMLElement
 * @param {string | HTMLElement} target
 * @param {Object} options
 * @returns {LiquidGlassController}
 */
exports.createLiquidGlass = function createLiquidGlass(target, options = {}) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  return new LiquidGlassController(el, options);
}

function readAttrOptions(el, defaults = {}) {
  const opts = { ...defaults };
  const map = {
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
  return opts;
}

/**
 * Automatically attaches LiquidGlassController to all existing and future
 * DOM elements matching the selector (default: '[data-liquid-glass], .liquid-glass').
 * Returns a cleanup function that disconnects the observer and destroys mounted controllers.
 *
 * @param {string | Object} [selectorOrOptions]
 * @param {Object} [defaultOptions]
 * @returns {() => void}
 */
exports.autoMount = function autoMount(selectorOrOptions = '[data-liquid-glass], .liquid-glass', defaultOptions = {}) {
  if (typeof document === 'undefined') return () => {};
  const selector =
    typeof selectorOrOptions === 'string'
      ? selectorOrOptions
      : selectorOrOptions.selector || '[data-liquid-glass], .liquid-glass';
  const baseOpts =
    typeof selectorOrOptions === 'object' && selectorOrOptions !== null
      ? selectorOrOptions
      : defaultOptions;

  const mounted = new Set();

  const attachEl = (el) => {
    if (!el || el.nodeType !== 1 || el._lgController) return;
    const ctrl = new LiquidGlassController(el, readAttrOptions(el, baseOpts));
    mounted.add(ctrl);
  };

  const detachTree = (node) => {
    if (!node || node.nodeType !== 1) return;
    if (node._lgController && mounted.has(node._lgController)) {
      mounted.delete(node._lgController);
      node._lgController.destroy();
    }
    if (node.querySelectorAll) {
      const children = node.querySelectorAll(selector);
      for (let i = 0; i < children.length; i++) {
        const c = children[i];
        if (c._lgController && mounted.has(c._lgController)) {
          mounted.delete(c._lgController);
          c._lgController.destroy();
        }
      }
    }
  };

  const initial = document.querySelectorAll(selector);
  for (let i = 0; i < initial.length; i++) attachEl(initial[i]);

  let mo = null;
  if (typeof MutationObserver !== 'undefined' && document.body) {
    mo = new MutationObserver((mutations) => {
      for (let m = 0; m < mutations.length; m++) {
        const mut = mutations[m];
        for (let i = 0; i < mut.addedNodes.length; i++) {
          const node = mut.addedNodes[i];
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
