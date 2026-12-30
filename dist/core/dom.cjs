var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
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
var stdin_exports = {};
__export(stdin_exports, {
  areRectsTouching: () => areRectsTouching,
  checkCanvasFilterBlur: () => checkCanvasFilterBlur,
  getDevicePixelRatio: () => getDevicePixelRatio,
  getReadableFillColor: () => getReadableFillColor,
  getReadableStrokeColor: () => getReadableStrokeColor,
  getRectDistance: () => getRectDistance,
  hasLiveBackgroundCanvas: () => hasLiveBackgroundCanvas,
  isIOSDevice: () => isIOSDevice,
  isMobileDevice: () => isMobileDevice,
  isSafariBrowser: () => isSafariBrowser,
  parseCssRgba: () => parseCssRgba
});
module.exports = __toCommonJS(stdin_exports);
let cachedLiveBgCanvas = null;
let lastLiveBgCheckAt = 0;
function hasLiveBackgroundCanvas() {
  if (typeof document === "undefined") return false;
  if (cachedLiveBgCanvas && cachedLiveBgCanvas.isConnected) {
    return cachedLiveBgCanvas.width > 0 && cachedLiveBgCanvas.height > 0;
  }
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (now - lastLiveBgCheckAt < 400) return false;
  lastLiveBgCheckAt = now;
  const c = document.querySelector(
    "canvas:not(.lg-lens-canvas):not(.lg-cluster-canvas):not(.lg-webgl-canvas)"
  );
  cachedLiveBgCanvas = c || null;
  return Boolean(c && c.width > 0 && c.height > 0);
}
function parseCssRgba(str) {
  if (!str || str === "transparent" || str === "rgba(0, 0, 0, 0)") {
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
      m[4] !== void 0 ? parseFloat(m[4]) : 1
    ];
  }
  return [38, 66, 138, 0.52];
}
function getReadableFillColor(bgCol, fallback = "rgba(30, 41, 59, 0.72)") {
  if (!bgCol || bgCol === "transparent" || bgCol === "rgba(0, 0, 0, 0)") {
    return fallback;
  }
  if (bgCol.startsWith("rgb")) {
    const m = bgCol.match(
      /rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/
    );
    if (m) {
      const r = Math.min(255, Math.round(parseFloat(m[1]) + 18));
      const g = Math.min(255, Math.round(parseFloat(m[2]) + 24));
      const b = Math.min(255, Math.round(parseFloat(m[3]) + 38));
      const a = m[4] !== void 0 ? Math.max(0.68, parseFloat(m[4])) : 0.85;
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    return bgCol;
  }
  return fallback;
}
function getReadableStrokeColor(borderCol, fallback = "rgba(148, 163, 184, 0.55)") {
  if (!borderCol || borderCol === "transparent" || borderCol === "rgba(0, 0, 0, 0)") {
    return fallback;
  }
  if (borderCol.startsWith("rgb")) {
    return borderCol;
  }
  return fallback;
}
function isMobileDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/Mobi|Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  if (typeof window !== "undefined") {
    if (typeof navigator.maxTouchPoints === "number" && navigator.maxTouchPoints > 1) {
      if (window.innerWidth <= 1024 || window.innerHeight <= 1024) return true;
    }
    if (window.matchMedia && (window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(max-width: 820px)").matches)) {
      return true;
    }
  }
  return false;
}
let cachedIsSafari = null;
function isSafariBrowser() {
  if (cachedIsSafari !== null) return cachedIsSafari;
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  cachedIsSafari = /Safari/i.test(ua) && !/Chrome|Chromium|CriOS|Edg|EdgiOS|OPR|FxiOS|Firefox/i.test(ua);
  return cachedIsSafari;
}
let cachedIsIOS = null;
function isIOSDevice() {
  if (cachedIsIOS !== null) return cachedIsIOS;
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  cachedIsIOS = /iPhone|iPad|iPod/i.test(ua) || /Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === "number" && navigator.maxTouchPoints > 1;
  return cachedIsIOS;
}
function getDevicePixelRatio(customDpr = 0, frosted = 0) {
  if (typeof customDpr === "number" && customDpr > 0) {
    return Math.max(0.5, Math.min(3, customDpr));
  }
  if (typeof window === "undefined") return 1;
  const sysDpr = window.devicePixelRatio || 1;
  const blur = typeof frosted === "number" && frosted > 0 ? frosted : 0;
  if (isMobileDevice() || isSafariBrowser()) {
    let target2 = 1.35;
    if (blur > 10) target2 = 1;
    else if (blur > 4) target2 = 1.05;
    else if (blur > 0) target2 = 1.2;
    return Math.min(sysDpr, target2);
  }
  let target = 2;
  if (blur > 14) target = 1;
  else if (blur > 6) target = 1.25;
  else if (blur > 0) target = 1.5;
  return Math.min(sysDpr, target);
}
let supportsCanvasFilterBlur = null;
function checkCanvasFilterBlur() {
  if (supportsCanvasFilterBlur !== null) return supportsCanvasFilterBlur;
  if (typeof document === "undefined") return false;
  try {
    const testC = document.createElement("canvas");
    const testCtx = testC.getContext("2d");
    supportsCanvasFilterBlur = Boolean(testCtx && typeof testCtx.filter === "string");
    return supportsCanvasFilterBlur;
  } catch {
    supportsCanvasFilterBlur = false;
    return false;
  }
}
function getRectDistance(r1, r2) {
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
function areRectsTouching(r1, r2, threshold = 56) {
  return getRectDistance(r1, r2) < threshold;
}
