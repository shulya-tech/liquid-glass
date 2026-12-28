/**
 * SolidJS Adapter for Liquid Glass UI (use:liquidGlass Directive + Component)
 */
const { createEffect, onCleanup, splitProps } = require('solid-js');
const { LiquidGlassController, OPTICAL_DEFAULTS } = require('./core.cjs');

/**
 * SolidJS Directive:
 * <div use:liquidGlass={() => ({ rim: rim(), ior: ior(), height: height(), frosted: frosted(), fusionDistance: fusionDistance() })}>...</div>
 *
 * @param {HTMLElement} el
 * @param {() => Object | Object} accessor
 */
exports.liquidGlass = function liquidGlass(el, accessor) {
  const initialOpts = typeof accessor === 'function' ? accessor() : accessor || {};
  const controller = new LiquidGlassController(el, initialOpts);

  createEffect(() => {
    const nextOpts = typeof accessor === 'function' ? accessor() : accessor || {};
    controller.update(nextOpts);
  });

  onCleanup(() => {
    controller.destroy();
  });

  return controller;
}

/**
 * SolidJS <LiquidGlass> Component (renders an actual DOM element without JSX compilation)
 */
exports.LiquidGlass = function LiquidGlass(props) {
  const [local, rest] = splitProps(props, [
    'as',
    'className',
    'class',
    'style',
    'children',
    'ref',
    'rim',
    'ior',
    'height',
    'frosted',
    'fusionDistance',
    'zIndex',
    'enabled',
    'dpr',
    'domCachePad'
  ]);

  const el = document.createElement(local.as || 'div');

  const applyClassAndStyle = () => {
    const cls = local.className || local.class;
    if (cls) el.className = cls;
    else if (el.className) el.className = '';

    if (local.style && typeof local.style === 'object') {
      Object.assign(el.style, local.style);
    } else if (typeof local.style === 'string') {
      el.style.cssText = local.style;
    }
  };

  const boundListeners = new Map();
  const applyRestProps = () => {
    const keys = Object.keys(rest);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const val = rest[key];
      if (key.startsWith('on') && key.length > 2 && typeof val === 'function') {
        const eventName = key.slice(2).toLowerCase();
        const prev = boundListeners.get(eventName);
        if (prev !== val) {
          if (prev) el.removeEventListener(eventName, prev);
          el.addEventListener(eventName, val);
          boundListeners.set(eventName, val);
        }
      } else if (val === undefined || val === null || val === false) {
        el.removeAttribute(key);
      } else if (val === true) {
        el.setAttribute(key, '');
      } else {
        el.setAttribute(key, String(val));
      }
    }
  };

  applyClassAndStyle();
  applyRestProps();

  if (local.children !== undefined && local.children !== null) {
    const appendChild = (c) => {
      if (c === null || c === undefined || typeof c === 'boolean') return;
      if (Array.isArray(c)) c.forEach(appendChild);
      else if (c instanceof Node) el.appendChild(c);
      else el.appendChild(document.createTextNode(String(c)));
    };
    appendChild(local.children);
  }
  if (typeof local.ref === 'function') {
    local.ref(el);
  }

  const getOpts = () => ({
    rim: local.rim ?? OPTICAL_DEFAULTS.rim,
    ior: local.ior ?? OPTICAL_DEFAULTS.ior,
    height: local.height ?? OPTICAL_DEFAULTS.height,
    frosted: local.frosted ?? OPTICAL_DEFAULTS.frosted,
    fusionDistance: local.fusionDistance ?? OPTICAL_DEFAULTS.fusionDistance,
    zIndex: local.zIndex,
    enabled: local.enabled ?? true,
    dpr: local.dpr ?? OPTICAL_DEFAULTS.dpr,
    domCachePad: local.domCachePad ?? OPTICAL_DEFAULTS.domCachePad
  });

  const controller = new LiquidGlassController(el, getOpts());

  createEffect(() => {
    applyClassAndStyle();
    applyRestProps();
    controller.update(getOpts());
  });

  onCleanup(() => {
    for (const [eventName, fn] of boundListeners.entries()) {
      el.removeEventListener(eventName, fn);
    }
    boundListeners.clear();
    controller.destroy();
  });

  return el;
}

exports.LiquidGlassController = require('./core.cjs').LiquidGlassController;
exports.createLiquidGlass = require('./core.cjs').createLiquidGlass;
exports.autoMount = require('./core.cjs').autoMount;
exports.OPTICAL_DEFAULTS = require('./core.cjs').OPTICAL_DEFAULTS;
exports.OPTICAL_LIMITS = require('./core.cjs').OPTICAL_LIMITS;
exports.scheduleStageRedraw = require('./core.cjs').scheduleStageRedraw;
exports.redrawStageNow = require('./core.cjs').redrawStageNow;
exports.setUseWebGL = require('./core.cjs').setUseWebGL;
exports.isWebGLActive = require('./core.cjs').isWebGLActive;
exports.default = liquidGlass;
