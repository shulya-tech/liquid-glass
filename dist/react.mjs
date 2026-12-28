/**
 * React Adapter for Liquid Glass UI
 */
import React, { useEffect, useRef, useCallback, forwardRef } from 'react';
import { LiquidGlassController, OPTICAL_DEFAULTS } from './core.mjs';

/**
 * React Hook to turn any ref element into a Liquid Glass block
 */
export function useLiquidGlass(options = {}) {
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

/**
 * <LiquidGlass> React Component
 */
export const LiquidGlass = forwardRef(function LiquidGlass(
  {
    rim = OPTICAL_DEFAULTS.rim,
    ior = OPTICAL_DEFAULTS.ior,
    height = OPTICAL_DEFAULTS.height,
    frosted = OPTICAL_DEFAULTS.frosted,
    fusionDistance,
    zIndex,
    enabled = true,
    dpr = OPTICAL_DEFAULTS.dpr,
    domCachePad = OPTICAL_DEFAULTS.domCachePad,
    as: Component = 'div',
    style,
    className,
    children,
    ...rest
  },
  externalRef
) {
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
      if (typeof externalRef === 'function') {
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
export default LiquidGlass;
