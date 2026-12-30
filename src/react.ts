/**
 * React Adapter for Liquid Glass UI
 */
import React, { useEffect, useRef, useCallback, forwardRef } from 'react';
import { LiquidGlassController, OPTICAL_DEFAULTS } from './core';
import type { LiquidGlassOptions } from './core';

export interface LiquidGlassProps extends LiquidGlassOptions, React.HTMLAttributes<HTMLElement> {
  as?: React.ElementType;
  children?: React.ReactNode;
}

export function useLiquidGlass<T extends HTMLElement = HTMLElement>(
  options: LiquidGlassOptions = {}
): React.RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const controllerRef = useRef<LiquidGlassController | null>(null);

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

export const LiquidGlass = forwardRef<HTMLElement, LiquidGlassProps>(function LiquidGlass(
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
  const internalRef = useLiquidGlass<HTMLElement>({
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
    (node: HTMLElement | null) => {
      internalRef.current = node;
      if (typeof externalRef === 'function') {
        externalRef(node);
      } else if (externalRef) {
        (externalRef as React.MutableRefObject<HTMLElement | null>).current = node;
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
} from './core';
export type { LiquidGlassOptions, OpticalOptions } from './core';
export default LiquidGlass;
