/**
 * Angular Adapter for Liquid Glass UI
 */
const { LiquidGlassController, OPTICAL_DEFAULTS } = require('./core.cjs');

/**
 * Framework-agnostic Angular Directive Controller Class
 * Can be used directly with Angular's @Directive({ selector: '[liquidGlass]', standalone: true })
 * or instantiated via ElementRef in any Angular component.
 */
const LiquidGlassDirective = exports.LiquidGlassDirective = class LiquidGlassDirective {
  /**
   * @param {{ nativeElement: HTMLElement } | HTMLElement} elementRef
   */
  constructor(elementRef) {
    this.el = elementRef && elementRef.nativeElement ? elementRef.nativeElement : elementRef;
    this.rim = OPTICAL_DEFAULTS.rim;
    this.ior = OPTICAL_DEFAULTS.ior;
    this.height = OPTICAL_DEFAULTS.height;
    this.frosted = OPTICAL_DEFAULTS.frosted;
    this.fusionDistance = OPTICAL_DEFAULTS.fusionDistance;
    this.zIndex = undefined;
    this.enabled = true;
    this.dpr = OPTICAL_DEFAULTS.dpr;
    this.domCachePad = OPTICAL_DEFAULTS.domCachePad;
    this.liquidGlass = null;
    this._controller = null;
  }

  _buildOpts() {
    if (typeof this.liquidGlass === 'object' && this.liquidGlass !== null) {
      return this.liquidGlass;
    }
    return {
      rim: this.rim,
      ior: this.ior,
      height: this.height,
      frosted: this.frosted,
      fusionDistance: this.fusionDistance,
      zIndex: this.zIndex,
      enabled: this.enabled,
      dpr: this.dpr,
      domCachePad: this.domCachePad
    };
  }

  ngOnInit() {
    this._controller = new LiquidGlassController(this.el, this._buildOpts());
  }

  ngOnChanges() {
    if (this._controller) {
      this._controller.update(this._buildOpts());
    }
  }

  ngOnDestroy() {
    if (this._controller) {
      this._controller.destroy();
      this._controller = null;
    }
  }
}

/**
 * Helper to attach LiquidGlass directly inside Angular ngAfterViewInit
 */
exports.attachAngularLiquidGlass = function attachAngularLiquidGlass(elementRef, options = {}) {
  const el = elementRef && elementRef.nativeElement ? elementRef.nativeElement : elementRef;
  return new LiquidGlassController(el, options);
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
exports.default = LiquidGlassDirective;
