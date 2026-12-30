/**
 * DOM, Canvas & Device Inspection Utilities
 */

import type { RgbaTuple } from './types';

let cachedLiveBgCanvas: HTMLCanvasElement | null = null;
let lastLiveBgCheckAt = 0;

export function hasLiveBackgroundCanvas(): boolean {
  if (typeof document === 'undefined') return false;
  if (cachedLiveBgCanvas && cachedLiveBgCanvas.isConnected) {
    return cachedLiveBgCanvas.width > 0 && cachedLiveBgCanvas.height > 0;
  }
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastLiveBgCheckAt < 400) return false;
  lastLiveBgCheckAt = now;
  const c = document.querySelector<HTMLCanvasElement>(
    'canvas:not(.lg-lens-canvas):not(.lg-cluster-canvas):not(.lg-webgl-canvas)'
  );
  cachedLiveBgCanvas = c || null;
  return Boolean(c && c.width > 0 && c.height > 0);
}

export function parseCssRgba(str: string | null | undefined): RgbaTuple {
  if (!str || str === 'transparent' || str === 'rgba(0, 0, 0, 0)') {
    return [255, 255, 255, 0];
  }
  const m = str.match(
    /rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/
  );
  if (m) {
    return [
      parseFloat(m[1]) || 0,
      parseFloat(m[2]) || 0,
      parseFloat(m[3]) || 0,
      m[4] !== undefined ? parseFloat(m[4]) : 1.0
    ];
  }
  return [38, 66, 138, 0.52];
}

export function getReadableFillColor(bgCol: string, fallback = 'rgba(30, 41, 59, 0.72)'): string {
  if (!bgCol || bgCol === 'transparent' || bgCol === 'rgba(0, 0, 0, 0)') {
    return fallback;
  }
  if (bgCol.startsWith('rgb')) {
    const m = bgCol.match(
      /rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/
    );
    if (m) {
      const r = Math.min(255, Math.round(parseFloat(m[1]) + 18));
      const g = Math.min(255, Math.round(parseFloat(m[2]) + 24));
      const b = Math.min(255, Math.round(parseFloat(m[3]) + 38));
      const a = m[4] !== undefined ? Math.max(0.68, parseFloat(m[4])) : 0.85;
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    return bgCol;
  }
  return fallback;
}

export function getReadableStrokeColor(
  borderCol: string,
  fallback = 'rgba(148, 163, 184, 0.55)'
): string {
  if (!borderCol || borderCol === 'transparent' || borderCol === 'rgba(0, 0, 0, 0)') {
    return fallback;
  }
  if (borderCol.startsWith('rgb')) {
    return borderCol;
  }
  return fallback;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Mobi|Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  if (typeof window !== 'undefined') {
    if (typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1) {
      if (window.innerWidth <= 1024 || window.innerHeight <= 1024) return true;
    }
    if (
      window.matchMedia &&
      (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(max-width: 820px)').matches)
    ) {
      return true;
    }
  }
  return false;
}

let cachedIsSafari: boolean | null = null;

export function isSafariBrowser(): boolean {
  if (cachedIsSafari !== null) return cachedIsSafari;
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  cachedIsSafari =
    /Safari/i.test(ua) && !/Chrome|Chromium|CriOS|Edg|EdgiOS|OPR|FxiOS|Firefox/i.test(ua);
  return cachedIsSafari;
}

let cachedIsIOS: boolean | null = null;

export function isIOSDevice(): boolean {
  if (cachedIsIOS !== null) return cachedIsIOS;
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  cachedIsIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) &&
      typeof navigator.maxTouchPoints === 'number' &&
      navigator.maxTouchPoints > 1);
  return cachedIsIOS;
}

export function getDevicePixelRatio(customDpr = 0, frosted = 0): number {
  if (typeof customDpr === 'number' && customDpr > 0) {
    return Math.max(0.5, Math.min(3.0, customDpr));
  }
  if (typeof window === 'undefined') return 1;

  const sysDpr = window.devicePixelRatio || 1;
  const blur = typeof frosted === 'number' && frosted > 0 ? frosted : 0;

  if (isMobileDevice() || isSafariBrowser()) {
    let target = 1.35;
    if (blur > 10) target = 1.0;
    else if (blur > 4) target = 1.05;
    else if (blur > 0) target = 1.2;
    return Math.min(sysDpr, target);
  }

  let target = 2.0;
  if (blur > 14) target = 1.0;
  else if (blur > 6) target = 1.25;
  else if (blur > 0) target = 1.5;
  return Math.min(sysDpr, target);
}

let supportsCanvasFilterBlur: boolean | null = null;

export function checkCanvasFilterBlur(): boolean {
  if (supportsCanvasFilterBlur !== null) return supportsCanvasFilterBlur;
  if (typeof document === 'undefined') return false;
  try {
    const testC = document.createElement('canvas');
    const testCtx = testC.getContext('2d');
    supportsCanvasFilterBlur = Boolean(testCtx && typeof testCtx.filter === 'string');
    return supportsCanvasFilterBlur;
  } catch {
    supportsCanvasFilterBlur = false;
    return false;
  }
}

export function getRectDistance(
  r1: { left: number; top: number; width: number; height: number },
  r2: { left: number; top: number; width: number; height: number }
): number {
  const dx = Math.max(
    0,
    Math.abs(r1.left + r1.width * 0.5 - (r2.left + r2.width * 0.5)) - (r1.width + r2.width) * 0.5
  );
  const dy = Math.max(
    0,
    Math.abs(r1.top + r1.height * 0.5 - (r2.top + r2.height * 0.5)) - (r1.height + r2.height) * 0.5
  );
  return Math.hypot(dx, dy);
}

export function areRectsTouching(
  r1: { left: number; top: number; width: number; height: number },
  r2: { left: number; top: number; width: number; height: number },
  threshold = 56
): boolean {
  return getRectDistance(r1, r2) < threshold;
}
