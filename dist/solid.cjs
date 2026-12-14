/**
 * SolidJS Adapter for Liquid Glass UI (use:liquidGlass Directive + Component)
 */
const { createEffect, onCleanup } = require('solid-js');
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
  const el = document.createElement(props.as || 'div');
  if (props.className || props.class) {
    el.className = props.className || props.class;
  }
  if (props.style && typeof props.style === 'object') {
    Object.assign(el.style, props.style);
  }
  if (props.children !== undefined && props.children !== null) {
    const appendChild = (c) => {
      if (c === null || c === undefined || typeof c === 'boolean') return;
      if (Array.isArray(c)) c.forEach(appendChild);
      else if (c instanceof Node) el.appendChild(c);
      else el.appendChild(document.createTextNode(String(c)));
    };
    appendChild(props.children);
  }
  if (typeof props.ref === 'function') {
    props.ref(el);
  }

  const getOpts = () => ({
    rim: props.rim ?? OPTICAL_DEFAULTS.rim,
    ior: props.ior ?? OPTICAL_DEFAULTS.ior,
    height: props.height ?? OPTICAL_DEFAULTS.height,
    frosted: props.frosted ?? OPTICAL_DEFAULTS.frosted,
    fusionDistance: props.fusionDistance ?? OPTICAL_DEFAULTS.fusionDistance,
    zIndex: props.zIndex,
    enabled: props.enabled ?? true,
    dpr: props.dpr ?? OPTICAL_DEFAULTS.dpr
  });

  const controller = new LiquidGlassController(el, getOpts());

  createEffect(() => {
    controller.update(getOpts());
  });

  onCleanup(() => {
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
