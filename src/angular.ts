/**
 * Angular Adapter for Liquid Glass UI
 */
import { LiquidGlassController, OPTICAL_DEFAULTS } from './core';
import type { LiquidGlassOptions } from './core';

export type ElementRefLike = { nativeElement: HTMLElement } | HTMLElement;

export class LiquidGlassDirective {
  public el: HTMLElement;
  public rim = OPTICAL_DEFAULTS.rim;
  public ior = OPTICAL_DEFAULTS.ior;
  public height = OPTICAL_DEFAULTS.height;
  public frosted = OPTICAL_DEFAULTS.frosted;
  public fusionDistance = OPTICAL_DEFAULTS.fusionDistance;
  public zIndex: number | 'auto' | undefined = undefined;
  public enabled = true;
  public dpr = OPTICAL_DEFAULTS.dpr;
  public domCachePad = OPTICAL_DEFAULTS.domCachePad;
  public liquidGlass: LiquidGlassOptions | null = null;
  private _controller: LiquidGlassController | null = null;

  constructor(elementRef: ElementRefLike) {
    this.el =
      elementRef && 'nativeElement' in elementRef ? elementRef.nativeElement : elementRef;
  }

  private _buildOpts(): LiquidGlassOptions {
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

  ngOnInit(): void {
    this._controller = new LiquidGlassController(this.el, this._buildOpts());
  }

  ngOnChanges(): void {
    if (this._controller) {
      this._controller.update(this._buildOpts());
    }
  }

  ngOnDestroy(): void {
    if (this._controller) {
      this._controller.destroy();
      this._controller = null;
    }
  }
}

export function attachAngularLiquidGlass(
  elementRef: ElementRefLike,
  options: LiquidGlassOptions = {}
): LiquidGlassController {
  const el =
    elementRef && 'nativeElement' in elementRef ? elementRef.nativeElement : elementRef;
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
} from './core';
export type { LiquidGlassOptions, OpticalOptions } from './core';
export default LiquidGlassDirective;
