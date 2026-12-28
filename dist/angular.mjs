/**
 * Angular Adapter for Liquid Glass UI
 */
import { LiquidGlassController, OPTICAL_DEFAULTS } from './core.mjs';

/**
 * Framework-agnostic Angular Directive Controller Class
 * Can be used directly with Angular's @Directive({ selector: '[liquidGlass]', standalone: true })
 * or instantiated via ElementRef in any Angular component.
 */
export class LiquidGlassDirective {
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
export function attachAngularLiquidGlass(elementRef, options = {}) {
  const el = elementRef && elementRef.nativeElement ? elementRef.nativeElement : elementRef;
  return new LiquidGlassController(el, options);
}

export {
  LiquidGlassController,
  createLiquidGlass,
  autoMount,
  OPTICAL_DEFAULTS,
  OPTICAL_LIMITS,
  scheduleStageRedraw,
  redrawStageNow,
  setUseWebGL,
  isWebGLActive
} from './core.mjs';
export default LiquidGlassDirective;
