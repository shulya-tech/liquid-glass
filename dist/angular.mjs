var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
import { LiquidGlassController, OPTICAL_DEFAULTS } from "./core.mjs";
class LiquidGlassDirective {
  constructor(elementRef) {
    __publicField(this, "el");
    __publicField(this, "rim", OPTICAL_DEFAULTS.rim);
    __publicField(this, "ior", OPTICAL_DEFAULTS.ior);
    __publicField(this, "height", OPTICAL_DEFAULTS.height);
    __publicField(this, "frosted", OPTICAL_DEFAULTS.frosted);
    __publicField(this, "fusionDistance", OPTICAL_DEFAULTS.fusionDistance);
    __publicField(this, "zIndex");
    __publicField(this, "enabled", true);
    __publicField(this, "dpr", OPTICAL_DEFAULTS.dpr);
    __publicField(this, "domCachePad", OPTICAL_DEFAULTS.domCachePad);
    __publicField(this, "liquidGlass", null);
    __publicField(this, "_controller", null);
    this.el = elementRef && "nativeElement" in elementRef ? elementRef.nativeElement : elementRef;
  }
  _buildOpts() {
    if (typeof this.liquidGlass === "object" && this.liquidGlass !== null) {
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
function attachAngularLiquidGlass(elementRef, options = {}) {
  const el = elementRef && "nativeElement" in elementRef ? elementRef.nativeElement : elementRef;
  return new LiquidGlassController(el, options);
}
import {
  LiquidGlassController as LiquidGlassController2,
  createLiquidGlass,
  autoMount,
  OPTICAL_DEFAULTS as OPTICAL_DEFAULTS2,
  OPTICAL_LIMITS,
  scheduleStageRedraw,
  redrawStageNow,
  setUseWebGL,
  isWebGLActive
} from "./core.mjs";
var stdin_default = LiquidGlassDirective;
export {
  LiquidGlassController2 as LiquidGlassController,
  LiquidGlassDirective,
  OPTICAL_DEFAULTS2 as OPTICAL_DEFAULTS,
  OPTICAL_LIMITS,
  attachAngularLiquidGlass,
  autoMount,
  createLiquidGlass,
  stdin_default as default,
  isWebGLActive,
  redrawStageNow,
  scheduleStageRedraw,
  setUseWebGL
};
