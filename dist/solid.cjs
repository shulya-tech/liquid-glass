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
  LiquidGlass: () => LiquidGlass,
  LiquidGlassController: () => import_core2.LiquidGlassController,
  OPTICAL_DEFAULTS: () => import_core2.OPTICAL_DEFAULTS,
  OPTICAL_LIMITS: () => import_core2.OPTICAL_LIMITS,
  autoMount: () => import_core2.autoMount,
  createLiquidGlass: () => import_core2.createLiquidGlass,
  default: () => stdin_default,
  isWebGLActive: () => import_core2.isWebGLActive,
  liquidGlass: () => liquidGlass,
  redrawStageNow: () => import_core2.redrawStageNow,
  scheduleStageRedraw: () => import_core2.scheduleStageRedraw,
  setUseWebGL: () => import_core2.setUseWebGL
});
module.exports = __toCommonJS(stdin_exports);
var import_solid_js = require("solid-js");
var import_core = require("./core.cjs");
var import_core2 = require("./core.cjs");
function liquidGlass(el, accessor) {
  const initialOpts = typeof accessor === "function" ? accessor() : accessor || {};
  const controller = new import_core.LiquidGlassController(el, initialOpts);
  (0, import_solid_js.createEffect)(() => {
    const nextOpts = typeof accessor === "function" ? accessor() : accessor || {};
    controller.update(nextOpts);
  });
  (0, import_solid_js.onCleanup)(() => {
    controller.destroy();
  });
  return controller;
}
function LiquidGlass(props) {
  const [local, rest] = (0, import_solid_js.splitProps)(props, [
    "as",
    "className",
    "class",
    "style",
    "children",
    "ref",
    "rim",
    "ior",
    "height",
    "frosted",
    "fusionDistance",
    "zIndex",
    "enabled",
    "dpr",
    "domCachePad"
  ]);
  const el = document.createElement(local.as || "div");
  const applyClassAndStyle = () => {
    const cls = local.className || local.class;
    if (cls) el.className = cls;
    else if (el.className) el.className = "";
    if (local.style && typeof local.style === "object") {
      Object.assign(el.style, local.style);
    } else if (typeof local.style === "string") {
      el.style.cssText = local.style;
    }
  };
  const boundListeners = /* @__PURE__ */ new Map();
  const applyRestProps = () => {
    const keys = Object.keys(rest);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const val = rest[key];
      if (key.startsWith("on") && key.length > 2 && typeof val === "function") {
        const eventName = key.slice(2).toLowerCase();
        const prev = boundListeners.get(eventName);
        if (prev !== val) {
          if (prev) el.removeEventListener(eventName, prev);
          el.addEventListener(eventName, val);
          boundListeners.set(eventName, val);
        }
      } else if (val === void 0 || val === null || val === false) {
        el.removeAttribute(key);
      } else if (val === true) {
        el.setAttribute(key, "");
      } else {
        el.setAttribute(key, String(val));
      }
    }
  };
  applyClassAndStyle();
  applyRestProps();
  if (local.children !== void 0 && local.children !== null) {
    const appendChild = (c) => {
      if (c === null || c === void 0 || typeof c === "boolean") return;
      if (Array.isArray(c)) c.forEach(appendChild);
      else if (c instanceof Node) el.appendChild(c);
      else el.appendChild(document.createTextNode(String(c)));
    };
    appendChild(local.children);
  }
  if (typeof local.ref === "function") {
    local.ref(el);
  }
  const getOpts = () => ({
    rim: local.rim ?? import_core.OPTICAL_DEFAULTS.rim,
    ior: local.ior ?? import_core.OPTICAL_DEFAULTS.ior,
    height: local.height ?? import_core.OPTICAL_DEFAULTS.height,
    frosted: local.frosted ?? import_core.OPTICAL_DEFAULTS.frosted,
    fusionDistance: local.fusionDistance ?? import_core.OPTICAL_DEFAULTS.fusionDistance,
    zIndex: local.zIndex,
    enabled: local.enabled ?? true,
    dpr: local.dpr ?? import_core.OPTICAL_DEFAULTS.dpr,
    domCachePad: local.domCachePad ?? import_core.OPTICAL_DEFAULTS.domCachePad
  });
  const controller = new import_core.LiquidGlassController(el, getOpts());
  (0, import_solid_js.createEffect)(() => {
    applyClassAndStyle();
    applyRestProps();
    controller.update(getOpts());
  });
  (0, import_solid_js.onCleanup)(() => {
    for (const [eventName, fn] of boundListeners.entries()) {
      el.removeEventListener(eventName, fn);
    }
    boundListeners.clear();
    controller.destroy();
  });
  return el;
}
var stdin_default = liquidGlass;
