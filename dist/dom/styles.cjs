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
  applyElementTransform: () => applyElementTransform,
  buildLinearGradient: () => buildLinearGradient,
  extractLinearGradientSpec: () => extractLinearGradientSpec,
  getEffectiveZIndex: () => getEffectiveZIndex,
  isElementBelowBgCanvas: () => isElementBelowBgCanvas,
  isVisibleColor: () => isVisibleColor,
  resolveCanvasFont: () => resolveCanvasFont
});
module.exports = __toCommonJS(stdin_exports);
function resolveCanvasFont(style) {
  const weight = style.fontWeight || "400";
  const size = style.fontSize || "16px";
  let family = style.fontFamily || "sans-serif";
  family = family.replace(/var\([^)]+\),?\s*/g, "");
  family = family.replace(/^,\s*|,\s*$/g, "").trim();
  if (!family) {
    family = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  }
  return `${weight} ${size} ${family}`;
}
function isVisibleColor(col) {
  return Boolean(col && col !== "transparent" && col !== "rgba(0, 0, 0, 0)" && col !== "none");
}
function splitTopLevelCommas(str) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) {
      parts.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = str.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}
const linearGradSpecCache = /* @__PURE__ */ new Map();
function extractLinearGradientSpec(bgImage) {
  if (!bgImage || !bgImage.includes("linear-gradient(")) return null;
  if (linearGradSpecCache.has(bgImage)) {
    return linearGradSpecCache.get(bgImage);
  }
  const start = bgImage.indexOf("linear-gradient(");
  let depth = 0;
  let end = -1;
  for (let i = start + 15; i < bgImage.length; i++) {
    if (bgImage[i] === "(") depth++;
    else if (bgImage[i] === ")") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) return null;
  const inner = bgImage.slice(start + 16, end);
  const args = splitTopLevelCommas(inner);
  if (args.length < 2) return null;
  let dir = "to bottom";
  let stopStartIdx = 0;
  const first = args[0].toLowerCase();
  if (first.startsWith("to ") || first.endsWith("deg") || first.endsWith("rad") || first.endsWith("turn")) {
    dir = first;
    stopStartIdx = 1;
  }
  const stops = [];
  for (let i = stopStartIdx; i < args.length; i++) {
    const token = args[i];
    if (!token) continue;
    const pctMatch = token.match(/\s+([\d.]+)%\s*$/);
    const color = pctMatch ? token.slice(0, pctMatch.index).trim() : token;
    const pos = pctMatch ? Math.max(0, Math.min(1, parseFloat(pctMatch[1]) / 100)) : null;
    if (color) stops.push({ color, pos });
  }
  if (stops.length < 2) return null;
  const last = stops.length - 1;
  for (let i = 0; i < stops.length; i++) {
    if (stops[i].pos === null) {
      stops[i].pos = i / last;
    }
  }
  const spec = { dir, stops };
  if (linearGradSpecCache.size > 256) linearGradSpecCache.clear();
  linearGradSpecCache.set(bgImage, spec);
  return spec;
}
function buildLinearGradient(spec, left, top, right, bottom, ctx) {
  if (!spec) return null;
  const w = Math.max(1, right - left);
  const h = Math.max(1, bottom - top);
  let x0 = left;
  let y0 = top;
  let x1 = left;
  let y1 = bottom;
  const degMatch = spec.dir.match(/^(-?[\d.]+)deg/);
  if (degMatch) {
    const rad = (parseFloat(degMatch[1]) - 90) * Math.PI / 180;
    const cx = left + w * 0.5;
    const cy = top + h * 0.5;
    const halfDiag = Math.hypot(w, h) * 0.5;
    x0 = cx - Math.cos(rad) * halfDiag;
    y0 = cy - Math.sin(rad) * halfDiag;
    x1 = cx + Math.cos(rad) * halfDiag;
    y1 = cy + Math.sin(rad) * halfDiag;
  } else if (spec.dir.includes("to right") && spec.dir.includes("bottom")) {
    x0 = left;
    y0 = top;
    x1 = right;
    y1 = bottom;
  } else if (spec.dir.includes("to right")) {
    x0 = left;
    y0 = top;
    x1 = right;
    y1 = top;
  } else if (spec.dir.includes("to left")) {
    x0 = right;
    y0 = top;
    x1 = left;
    y1 = top;
  } else if (spec.dir.includes("to top")) {
    x0 = left;
    y0 = bottom;
    x1 = left;
    y1 = top;
  }
  try {
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < spec.stops.length; i++) {
      grad.addColorStop(spec.stops[i].pos ?? 0, spec.stops[i].color);
    }
    return grad;
  } catch {
    return null;
  }
}
function applyElementTransform(ctx, style, r) {
  const tf = style.transform;
  if (!tf || tf === "none" || typeof DOMMatrix === "undefined") return;
  try {
    const m = new DOMMatrix(tf);
    if (m.isIdentity) return;
    let ox = r.left + r.width * 0.5;
    let oy = r.top + r.height * 0.5;
    if (style.transformOrigin) {
      const parts = style.transformOrigin.split(/\s+/);
      if (parts.length >= 2) {
        const px = parseFloat(parts[0]);
        const py = parseFloat(parts[1]);
        if (!Number.isNaN(px)) ox = r.left + px;
        if (!Number.isNaN(py)) oy = r.top + py;
      }
    }
    ctx.translate(ox, oy);
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    ctx.translate(-ox, -oy);
  } catch {
  }
}
function getEffectiveZIndex(el) {
  let curr = el;
  while (curr && curr !== document.documentElement) {
    const z = parseInt(window.getComputedStyle(curr).zIndex, 10);
    if (!Number.isNaN(z)) return z;
    curr = curr.parentElement;
  }
  return 0;
}
function isElementBelowBgCanvas(el, elZ, bgCanvas, bgCanvasZ) {
  if (!bgCanvas) return false;
  if (el.contains(bgCanvas)) return true;
  if (elZ !== bgCanvasZ) return elZ < bgCanvasZ;
  const pos = el.compareDocumentPosition(bgCanvas);
  return Boolean(pos & Node.DOCUMENT_POSITION_FOLLOWING);
}
