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
  LiquidGlassController: () => import_core2.LiquidGlassController,
  LiquidGlassDirective: () => LiquidGlassDirective,
  OPTICAL_DEFAULTS: () => import_core2.OPTICAL_DEFAULTS,
  OPTICAL_LIMITS: () => import_core2.OPTICAL_LIMITS,
  attachAngularLiquidGlass: () => attachAngularLiquidGlass,
  autoMount: () => import_core2.autoMount,
  createLiquidGlass: () => import_core2.createLiquidGlass,
  default: () => stdin_default,
  isWebGLActive: () => import_core2.isWebGLActive,
  redrawStageNow: () => import_core2.redrawStageNow,
  scheduleStageRedraw: () => import_core2.scheduleStageRedraw,
  setUseWebGL: () => import_core2.setUseWebGL
});
module.exports = __toCommonJS(stdin_exports);
var import_core = require("./core.cjs");
var import_core2 = require("./core.cjs");
class LiquidGlassDirective {
  constructor(elementRef) {
    __publicField(this, "el");
    __publicField(this, "rim", import_core.OPTICAL_DEFAULTS.rim);
    __publicField(this, "ior", import_core.OPTICAL_DEFAULTS.ior);
    __publicField(this, "height", import_core.OPTICAL_DEFAULTS.height);
    __publicField(this, "frosted", import_core.OPTICAL_DEFAULTS.frosted);
    __publicField(this, "fusionDistance", import_core.OPTICAL_DEFAULTS.fusionDistance);
    __publicField(this, "zIndex");
    __publicField(this, "enabled", true);
    __publicField(this, "dpr", import_core.OPTICAL_DEFAULTS.dpr);
    __publicField(this, "domCachePad", import_core.OPTICAL_DEFAULTS.domCachePad);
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
    this._controller = new import_core.LiquidGlassController(this.el, this._buildOpts());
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
  return new import_core.LiquidGlassController(el, options);
}
var stdin_default = LiquidGlassDirective;
