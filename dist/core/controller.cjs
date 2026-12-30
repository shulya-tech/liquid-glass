var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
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
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
var stdin_exports = {};
__export(stdin_exports, {
  DEFAULT_SHADOW: () => DEFAULT_SHADOW,
  LiquidGlassController: () => LiquidGlassController,
  autoMount: () => autoMount,
  createLiquidGlass: () => createLiquidGlass
});
module.exports = __toCommonJS(stdin_exports);
var import_options = require("./options.cjs");
var import_dom = require("./dom.cjs");
var import_stage = require("./stage.cjs");
let ctrlCounter = 0;
const DEFAULT_SHADOW = "0 14px 28px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(0, 0, 0, 0.06)";
class LiquidGlassController {
  constructor(element, options = {}) {
    __publicField(this, "_id");
    __publicField(this, "element");
    __publicField(this, "options");
    __publicField(this, "enabled");
    __publicField(this, "_canvas", null);
    __publicField(this, "_ctx", null);
    __publicField(this, "_lensImg", null);
    __publicField(this, "_lut", null);
    __publicField(this, "_ro", null);
    __publicField(this, "_mo", null);
    __publicField(this, "_tint", [15, 23, 42, 0.35]);
    __publicField(this, "_savedBg", "");
    __publicField(this, "_savedShadow", "");
    __publicField(this, "_cachedZIndex", 50);
    __publicField(this, "_cachedRadius");
    __publicField(this, "_mounted", false);
    __publicField(this, "_fused", false);
    __publicField(this, "_rect", null);
    __publicField(this, "_rectDirty", true);
    __publicField(this, "_isManualPos", false);
    __publicField(this, "_inViewport", true);
    __publicField(this, "_scrollContainer", null);
    __publicField(this, "_clipAncestors", null);
    this._id = ++ctrlCounter;
    this.element = element;
    this.options = {
      ...(0, import_options.normalizeOptions)(options),
      zIndex: options.zIndex,
      enabled: options.enabled !== void 0 ? Boolean(options.enabled) : true,
      borderRadius: options.borderRadius
    };
    this.enabled = this.options.enabled;
    this._init();
  }
  _computeZIndex() {
    if (!this.element || typeof window === "undefined") return 20;
    if (this.options && typeof this.options.zIndex === "number") {
      return this.options.zIndex;
    }
    const directAttrZ = parseInt(this.element.getAttribute("data-lg-z-index") || "", 10);
    if (!Number.isNaN(directAttrZ)) return directAttrZ;
    let curr = this.element;
    while (curr && curr !== document.body && curr !== document.documentElement) {
      if (curr.getAttribute) {
        const attrZ = parseInt(curr.getAttribute("data-lg-z-index") || "", 10);
        if (!Number.isNaN(attrZ)) return attrZ;
      }
      const inlineZ = curr.style && curr.style.zIndex ? parseInt(curr.style.zIndex, 10) : NaN;
      if (!Number.isNaN(inlineZ) && inlineZ > 0) return inlineZ;
      curr = curr.parentElement;
    }
    if (this._cachedZIndex !== void 0) return this._cachedZIndex;
    const compZ = parseInt(window.getComputedStyle(this.element).zIndex, 10);
    if (!Number.isNaN(compZ) && compZ > 0) return compZ;
    return 20;
  }
  _init() {
    if (!this.element || typeof document === "undefined") return;
    this._cachedZIndex = this._computeZIndex();
    if (!this.element.style.position) {
      const computed2 = window.getComputedStyle(this.element);
      if (computed2.position === "static") {
        this.element.style.position = "relative";
      }
    }
    if (!this.element.style.isolation) {
      this.element.style.isolation = "isolate";
    }
    const computed = window.getComputedStyle(this.element);
    const attrTint = this.element.getAttribute("data-lg-tint");
    this._savedBg = attrTint || this.element.style.backgroundColor || computed.backgroundColor;
    this._tint = (0, import_dom.parseCssRgba)(this._savedBg);
    this.element.style.backgroundColor = "transparent";
    const existingShadow = this.element.style.boxShadow || computed.boxShadow;
    this._savedShadow = existingShadow || "none";
    this.element.style.boxShadow = "none";
    this.element._lgController = this;
    this._rect = null;
    this._rectDirty = true;
    this._inViewport = true;
    import_stage.controllerRegistry.add(this);
    (0, import_stage.attachGlobalStageListeners)();
    (0, import_stage.observeControllerVisibility)(this);
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => {
        this._cachedZIndex = this._computeZIndex();
        this._cachedRadius = void 0;
        this._rectDirty = true;
        if (this._inViewport !== false) (0, import_stage.scheduleStageRedraw)();
      });
      this._ro.observe(this.element);
    }
    if (typeof MutationObserver !== "undefined") {
      if (this.element.style.backgroundColor && this.element.style.backgroundColor !== "transparent") {
        this._savedBg = this.element.style.backgroundColor;
        this._tint = (0, import_dom.parseCssRgba)(this._savedBg);
        this.element.style.backgroundColor = "transparent";
      }
      this._mo = new MutationObserver(() => {
        this._cachedZIndex = this._computeZIndex();
        if (this.element) {
          const newAttrTint = this.element.getAttribute("data-lg-tint");
          if (newAttrTint) {
            this._savedBg = newAttrTint;
            this._tint = (0, import_dom.parseCssRgba)(newAttrTint);
          }
        }
        if (this._inViewport !== false) (0, import_stage.scheduleStageRedraw)(false);
      });
      this._mo.observe(this.element, {
        attributes: true,
        attributeFilter: ["data-lg-tint", "data-lg-z-index", "data-lg-shape", "class"]
      });
    }
    this._mounted = true;
    (0, import_stage.scheduleStageRedraw)(true);
  }
  _ensureFallbackCanvas() {
    if (this._canvas && this._ctx) return true;
    if (!this.element || typeof document === "undefined") return false;
    this.element.style.overflow = "hidden";
    const canvas = document.createElement("canvas");
    canvas.className = "lg-lens-canvas";
    canvas.setAttribute("aria-hidden", "true");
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
    this._ctx = canvas.getContext("2d");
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
  _getRect() {
    return this.getRect() || {
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      width: 0,
      height: 0
    };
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
    if (typeof this.options.borderRadius === "number") return this.options.borderRadius;
    const inlineRad = parseFloat(this.element.style.borderRadius);
    if (!Number.isNaN(inlineRad)) return inlineRad;
    if (this._cachedRadius !== void 0) return this._cachedRadius;
    const computed = window.getComputedStyle(this.element);
    this._cachedRadius = parseFloat(computed.borderRadius) || 0;
    return this._cachedRadius;
  }
  _getShape() {
    if (!this.element) return "rect";
    const attrShape = this.element.getAttribute("data-lg-shape");
    if (attrShape === "circle" || attrShape === "rect") return attrShape;
    const rad = this._getRadius();
    const r = this.getRect();
    if (r && Math.abs(r.width - r.height) < 1 && Math.abs(rad - r.width * 0.5) < 1) {
      return "circle";
    }
    return "rect";
  }
  _getTint() {
    return this._tint;
  }
  isTouchingAny(threshold = 40) {
    if (!this.element) return false;
    const myZ = this._cachedZIndex || 20;
    const r1 = this.element.getBoundingClientRect();
    for (const other of import_stage.controllerRegistry) {
      if (other === this || !other.element) continue;
      const otherZ = other._cachedZIndex || 20;
      if (myZ !== otherZ) continue;
      const r2 = other.element.getBoundingClientRect();
      if ((0, import_dom.areRectsTouching)(r1, r2, threshold)) return true;
    }
    return false;
  }
  update(newOptions = {}) {
    const merged = (0, import_options.normalizeOptions)({ ...this.options, ...newOptions });
    let lutChanged = false;
    let changed = false;
    if (newOptions.enabled !== void 0 && Boolean(newOptions.enabled) !== this.enabled) {
      this.enabled = Boolean(newOptions.enabled);
      if (this.element) {
        if (!this.enabled && this._savedBg) {
          this.element.style.backgroundColor = this._savedBg;
        } else if (this.enabled) {
          this.element.style.backgroundColor = "transparent";
        }
        if (this._canvas) {
          this._canvas.style.display = this.enabled ? "block" : "none";
        }
      }
      changed = true;
    }
    if (newOptions.zIndex !== void 0 && newOptions.zIndex !== this.options.zIndex) {
      this.options.zIndex = newOptions.zIndex;
      this._cachedZIndex = this._computeZIndex();
      changed = true;
    }
    const keys = [
      "rim",
      "ior",
      "height",
      "frosted",
      "fusionDistance",
      "dpr",
      "domCachePad"
    ];
    for (const key of keys) {
      if (merged[key] !== this.options[key]) {
        this.options[key] = merged[key];
        changed = true;
        if (key === "rim" || key === "ior" || key === "height" || key === "dpr") {
          lutChanged = true;
        }
      }
    }
    if (lutChanged) {
      this._lut = null;
    }
    this._cachedZIndex = this._computeZIndex();
    this._rectDirty = true;
    this._cachedRadius = void 0;
    if (changed) {
      (0, import_stage.scheduleStageRedraw)(true);
    }
  }
  refresh() {
    this._rectDirty = true;
    this._cachedRadius = void 0;
    this._cachedZIndex = this._computeZIndex();
    (0, import_stage.scheduleStageRedraw)(true);
  }
  destroy() {
    (0, import_stage.unobserveControllerVisibility)(this);
    (0, import_stage.cleanupControllerProxies)(this);
    import_stage.controllerRegistry.delete(this);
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
    if (this.element && this._savedShadow !== void 0) {
      this.element.style.boxShadow = this._savedShadow === DEFAULT_SHADOW ? "" : this._savedShadow;
    }
    if (this.element && this.element._lgController === this) {
      delete this.element._lgController;
    }
    this._mounted = false;
    (0, import_stage.scheduleStageRedraw)();
  }
}
function createLiquidGlass(target, options = {}) {
  const el = typeof target === "string" ? document.querySelector(target) : target;
  return new LiquidGlassController(el, options);
}
function readAttrOptions(el, defaults = {}) {
  const opts = { ...defaults };
  const map = {
    "data-lg-rim": "rim",
    "data-lg-ior": "ior",
    "data-lg-height": "height",
    "data-lg-frosted": "frosted",
    "data-lg-fusion-distance": "fusionDistance",
    "data-lg-z-index": "zIndex",
    "data-lg-dpr": "dpr",
    "data-lg-dom-cache-pad": "domCachePad"
  };
  for (const attr in map) {
    const val = el.getAttribute(attr);
    if (val !== null && val !== "") {
      const num = parseFloat(val);
      if (!Number.isNaN(num)) opts[map[attr]] = num;
    }
  }
  const enabledAttr = el.getAttribute("data-lg-enabled");
  if (enabledAttr === "false") opts.enabled = false;
  else if (enabledAttr === "true") opts.enabled = true;
  return opts;
}
function autoMount(selectorOrOptions = "[data-liquid-glass], .liquid-glass", defaultOptions = {}) {
  if (typeof document === "undefined") return () => {
  };
  const selector = typeof selectorOrOptions === "string" ? selectorOrOptions : selectorOrOptions.selector || "[data-liquid-glass], .liquid-glass";
  const baseOpts = typeof selectorOrOptions === "object" && selectorOrOptions !== null ? selectorOrOptions : defaultOptions;
  const mounted = /* @__PURE__ */ new Set();
  const attachEl = (el) => {
    const managed = el;
    if (!managed || managed.nodeType !== 1 || managed._lgController) return;
    const ctrl = new LiquidGlassController(managed, readAttrOptions(managed, baseOpts));
    mounted.add(ctrl);
  };
  const detachTree = (node) => {
    const managed = node;
    if (!managed || managed.nodeType !== 1) return;
    if (managed._lgController && mounted.has(managed._lgController)) {
      mounted.delete(managed._lgController);
      managed._lgController.destroy();
    }
    if (managed.querySelectorAll) {
      const children = managed.querySelectorAll(selector);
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
  if (typeof MutationObserver !== "undefined" && document.body) {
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
