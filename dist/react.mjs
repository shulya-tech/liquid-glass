import React, { useEffect, useRef, useCallback, forwardRef } from "react";
import { LiquidGlassController, OPTICAL_DEFAULTS } from "./core.mjs";
function useLiquidGlass(options = {}) {
  const ref = useRef(null);
  const controllerRef = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    controllerRef.current = new LiquidGlassController(ref.current, options);
    return () => {
      if (controllerRef.current) {
        controllerRef.current.destroy();
        controllerRef.current = null;
      }
    };
  }, []);
  useEffect(() => {
    if (controllerRef.current) {
      controllerRef.current.update({
        rim: options.rim,
        ior: options.ior,
        height: options.height,
        frosted: options.frosted,
        fusionDistance: options.fusionDistance,
        zIndex: options.zIndex,
        enabled: options.enabled,
        dpr: options.dpr,
        domCachePad: options.domCachePad
      });
    }
  }, [
    options.rim,
    options.ior,
    options.height,
    options.frosted,
    options.fusionDistance,
    options.zIndex,
    options.enabled,
    options.dpr,
    options.domCachePad
  ]);
  return ref;
}
const LiquidGlass = forwardRef(function LiquidGlass2({
  rim = OPTICAL_DEFAULTS.rim,
  ior = OPTICAL_DEFAULTS.ior,
  height = OPTICAL_DEFAULTS.height,
  frosted = OPTICAL_DEFAULTS.frosted,
  fusionDistance,
  zIndex,
  enabled = true,
  dpr = OPTICAL_DEFAULTS.dpr,
  domCachePad = OPTICAL_DEFAULTS.domCachePad,
  as: Component = "div",
  style,
  className,
  children,
  ...rest
}, externalRef) {
  const internalRef = useLiquidGlass({
    rim,
    ior,
    height,
    frosted,
    fusionDistance,
    zIndex,
    enabled,
    dpr,
    domCachePad
  });
  const setRefs = useCallback(
    (node) => {
      internalRef.current = node;
      if (typeof externalRef === "function") {
        externalRef(node);
      } else if (externalRef) {
        externalRef.current = node;
      }
    },
    [externalRef, internalRef]
  );
  return React.createElement(
    Component,
    {
      ref: setRefs,
      className,
      style,
      ...rest
    },
    children
  );
});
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
var stdin_default = LiquidGlass;
export {
  LiquidGlass,
  LiquidGlassController2 as LiquidGlassController,
  OPTICAL_DEFAULTS2 as OPTICAL_DEFAULTS,
  OPTICAL_LIMITS,
  autoMount,
  createLiquidGlass,
  stdin_default as default,
  isWebGLActive,
  redrawStageNow,
  scheduleStageRedraw,
  setUseWebGL,
  useLiquidGlass
};
