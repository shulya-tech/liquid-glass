/**
 * DOM, Canvas & Device Inspection Utilities
 * Handles CSS color parsing, mobile device heuristics, and canvas capability checks
 */

let cachedLiveBgCanvas = null;
let lastLiveBgCheckAt = 0;

/**
 * Checks if a live user-provided canvas exists in the background (cached to avoid DOM queries at 30Hz)
 */
exports.hasLiveBackgroundCanvas = function hasLiveBackgroundCanvas() {
  if (typeof document === 'undefined') return false;
  if (cachedLiveBgCanvas && cachedLiveBgCanvas.isConnected) {
    return cachedLiveBgCanvas.width > 0 && cachedLiveBgCanvas.height > 0;
  }
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastLiveBgCheckAt < 400) return false;
  lastLiveBgCheckAt = now;
  const c = document.querySelector(
    'canvas:not(.lg-lens-canvas):not(.lg-cluster-canvas):not(.lg-webgl-canvas)'
  );
  cachedLiveBgCanvas = c || null;
  return Boolean(c && c.width > 0 && c.height > 0);
}

/**
 * Parses CSS rgba/rgb color string into [r, g, b, a] tuple (0-255, 0-1)
 * @param {string} str - CSS color string
 * @returns {[number, number, number, number]}
 */
exports.parseCssRgba = function parseCssRgba(str) {
  if (!str || str === 'transparent' || str === 'rgba(0, 0, 0, 0)') {
    return [38, 66, 138, 0.52];
  }
  const m = str.match(/rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/);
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

/**
 * Computes readable fallback fill color for DOM overlay cards
 */
exports.getReadableFillColor = function getReadableFillColor(bgCol, fallback = 'rgba(30, 41, 59, 0.72)') {
  if (!bgCol || bgCol === 'transparent' || bgCol === 'rgba(0, 0, 0, 0)') {
    return fallback;
  }
  if (bgCol.startsWith('rgb')) {
    const m = bgCol.match(/rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/);
    if (m) {
      const r = Math.min(255, Math.round(parseFloat(m[1]) + 18));
      const g = Math.min(255, Math.round(parseFloat(m[2]) + 24));
      const b = Math.min(255, Math.round(parseFloat(m[3]) + 38));
      const a = m[4] !== undefined ? Math.max(0.68, parseFloat(m[4])) : 0.85;
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    return bgCol;
  }
  // Tailwind v4 oklab/oklch/color-mix fallback for slate-900/40 matte cards
  return fallback;
}

/**
 * Computes readable stroke color for DOM overlay borders
 */
exports.getReadableStrokeColor = function getReadableStrokeColor(borderCol, fallback = 'rgba(148, 163, 184, 0.55)') {
  if (!borderCol || borderCol === 'transparent' || borderCol === 'rgba(0, 0, 0, 0)') {
    return fallback;
  }
  if (borderCol.startsWith('rgb')) {
    return borderCol;
  }
  return fallback;
}

/**
 * Returns true if the client is a mobile device or touch-limited screen
 */
exports.isMobileDevice = function isMobileDevice() {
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

let cachedIsSafari = null;

/**
 * Returns true if running in Apple Safari (excluding Chrome/Edge/Firefox)
 */
exports.isSafariBrowser = function isSafariBrowser() {
  if (cachedIsSafari !== null) return cachedIsSafari;
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  cachedIsSafari = /Safari/i.test(ua) && !/Chrome|Chromium|CriOS|Edg|EdgiOS|OPR|FxiOS|Firefox/i.test(ua);
  return cachedIsSafari;
}

let cachedIsIOS = null;

/**
 * Returns true if running on Apple iOS / iPadOS (iPhone, iPad, iPod)
 */
exports.isIOSDevice = function isIOSDevice() {
  if (cachedIsIOS !== null) return cachedIsIOS;
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  cachedIsIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1);
  return cachedIsIOS;
}

/**
 * Resolves optimal DPR (Device Pixel Ratio) using Butteraugli-calibrated
 * psychovisual thresholds so frosted surfaces don't overspend GPU/CPU fill-rate.
 * @param {number} customDpr - Optional user-configured DPR override
 * @param {number} frosted - Effective blur/frosted level (0 = crisp refraction)
 * @returns {number} Effective device pixel ratio
 */
exports.getDevicePixelRatio = function getDevicePixelRatio(customDpr = 0, frosted = 0) {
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

let supportsCanvasFilterBlur = null;

/**
 * Detects whether 2D Canvas context supports the native CSS filter blur property
 */
exports.checkCanvasFilterBlur = function checkCanvasFilterBlur() {
  if (supportsCanvasFilterBlur !== null) return supportsCanvasFilterBlur;
  if (typeof document === 'undefined') return false;
  try {
    const testC = document.createElement('canvas');
    const testCtx = testC.getContext('2d');
    supportsCanvasFilterBlur = Boolean(testCtx && typeof testCtx.filter === 'string');
    return supportsCanvasFilterBlur;
  } catch {
    return (supportsCanvasFilterBlur = false);
  }
}

/**
 * Returns surface-to-surface distance between two DOM bounding rects
 * @param {DOMRect} r1 - First rect
 * @param {DOMRect} r2 - Second rect
 * @returns {number} Distance in pixels (0 if touching/overlapping)
 */
exports.getRectDistance = function getRectDistance(r1, r2) {
  const dx = Math.max(
    0,
    Math.abs(r1.left + r1.width * 0.5 - (r2.left + r2.width * 0.5)) -
      (r1.width + r2.width) * 0.5
  );
  const dy = Math.max(
    0,
    Math.abs(r1.top + r1.height * 0.5 - (r2.top + r2.height * 0.5)) -
      (r1.height + r2.height) * 0.5
  );
  return Math.hypot(dx, dy);
}

/**
 * Tests whether two DOM element bounding rects are touching / proximity-fused
 * @param {DOMRect} r1 - First rect
 * @param {DOMRect} r2 - Second rect
 * @param {number} threshold - Distance threshold in pixels
 * @returns {boolean}
 */
exports.areRectsTouching = function areRectsTouching(r1, r2, threshold = 56) {
  return getRectDistance(r1, r2) < threshold;
}
