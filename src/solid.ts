/**
 * SolidJS Adapter for Liquid Glass UI (use:liquidGlass Directive + Component)
 */
import { createEffect, onCleanup, splitProps } from 'solid-js';
import { LiquidGlassController, OPTICAL_DEFAULTS } from './core';
import type { LiquidGlassOptions } from './core';

export interface SolidLiquidGlassProps extends LiquidGlassOptions {
  as?: string;
  className?: string;
  class?: string;
  style?: string | Record<string, string | number>;
  children?: unknown;
  ref?: (el: HTMLElement) => void;
  [key: string]: unknown;
}

export function liquidGlass(
  el: HTMLElement,
  accessor?: (() => LiquidGlassOptions) | LiquidGlassOptions
): LiquidGlassController {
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

export function LiquidGlass(props: SolidLiquidGlassProps): HTMLElement {
  const [local, rest] = splitProps(props, [
    'as',
    'className',
    'class',
    'style',
    'children',
    'ref',
    'rim',
    'ior',
    'height',
    'frosted',
    'fusionDistance',
    'zIndex',
    'enabled',
    'dpr',
    'domCachePad'
  ]);

  const el = document.createElement((local.as as string) || 'div');

  const applyClassAndStyle = () => {
    const cls = (local.className as string) || (local.class as string);
    if (cls) el.className = cls;
    else if (el.className) el.className = '';

    if (local.style && typeof local.style === 'object') {
      Object.assign(el.style, local.style);
    } else if (typeof local.style === 'string') {
      el.style.cssText = local.style;
    }
  };

  const boundListeners = new Map<string, EventListener>();
  const applyRestProps = () => {
    const keys = Object.keys(rest);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const val = rest[key];
      if (key.startsWith('on') && key.length > 2 && typeof val === 'function') {
        const eventName = key.slice(2).toLowerCase();
        const prev = boundListeners.get(eventName);
        if (prev !== val) {
          if (prev) el.removeEventListener(eventName, prev);
          el.addEventListener(eventName, val as EventListener);
          boundListeners.set(eventName, val as EventListener);
        }
      } else if (val === undefined || val === null || val === false) {
        el.removeAttribute(key);
      } else if (val === true) {
        el.setAttribute(key, '');
      } else {
        el.setAttribute(key, String(val));
      }
    }
  };

  applyClassAndStyle();
  applyRestProps();

  if (local.children !== undefined && local.children !== null) {
    const appendChild = (c: unknown) => {
      if (c === null || c === undefined || typeof c === 'boolean') return;
      if (Array.isArray(c)) c.forEach(appendChild);
      else if (c instanceof Node) el.appendChild(c);
      else el.appendChild(document.createTextNode(String(c)));
    };
    appendChild(local.children);
  }
  if (typeof local.ref === 'function') {
    local.ref(el);
  }

  const getOpts = (): LiquidGlassOptions => ({
    rim: (local.rim as number | undefined) ?? OPTICAL_DEFAULTS.rim,
    ior: (local.ior as number | undefined) ?? OPTICAL_DEFAULTS.ior,
    height: (local.height as number | undefined) ?? OPTICAL_DEFAULTS.height,
    frosted: (local.frosted as number | undefined) ?? OPTICAL_DEFAULTS.frosted,
    fusionDistance: (local.fusionDistance as number | undefined) ?? OPTICAL_DEFAULTS.fusionDistance,
    zIndex: local.zIndex as number | 'auto' | undefined,
    enabled: (local.enabled as boolean | undefined) ?? true,
    dpr: (local.dpr as number | undefined) ?? OPTICAL_DEFAULTS.dpr,
    domCachePad: (local.domCachePad as number | undefined) ?? OPTICAL_DEFAULTS.domCachePad
  });

  const controller = new LiquidGlassController(el, getOpts());

  createEffect(() => {
    applyClassAndStyle();
    applyRestProps();
    controller.update(getOpts());
  });

  onCleanup(() => {
    for (const [eventName, fn] of boundListeners.entries()) {
      el.removeEventListener(eventName, fn);
    }
    boundListeners.clear();
    controller.destroy();
  });

  return el;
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
export default liquidGlass;
