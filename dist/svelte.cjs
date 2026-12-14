/**
 * Svelte Adapter for Liquid Glass UI (use:liquidGlass Action + Helper)
 */
const { LiquidGlassController } = require('./core.cjs');

/**
 * Svelte Action:
 * <div use:liquidGlass={{ rim: 16, ior: 1.46, height: 18, frosted: 0, fusionDistance: 88 }}>...</div>
 *
 * @param {HTMLElement} node
 * @param {Object} options
 */
exports.liquidGlass = function liquidGlass(node, options = {}) {
  const controller = new LiquidGlassController(node, options);

  return {
    update(newOptions = {}) {
      controller.update(newOptions);
    },
    destroy() {
      controller.destroy();
    }
  };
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
