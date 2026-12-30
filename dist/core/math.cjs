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
  blendSurfaces: () => blendSurfaces,
  evalCircle: () => evalCircle,
  evalRoundedRect: () => evalRoundedRect,
  sampleTable: () => sampleTable
});
module.exports = __toCommonJS(stdin_exports);
function sampleTable(table, u) {
  if (u <= 0) return table[0];
  if (u >= 1) return table[255];
  const pos = u * 255;
  const idx = pos | 0;
  if (idx >= 255) return table[255];
  const frac = pos - idx;
  return table[idx] + (table[idx + 1] - table[idx]) * frac;
}
function evalRoundedRect(px, py, halfW, halfH, rad) {
  const r = Math.min(rad, halfW, halfH);
  const qx = Math.abs(px) - halfW + r;
  const qy = Math.abs(py) - halfH + r;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
}
function evalCircle(px, py, r) {
  return Math.hypot(px, py) - r;
}
function blendSurfaces(d1, d2, span) {
  if (span <= 1e-3) return Math.min(d1, d2);
  const diff = Math.abs(d1 - d2);
  if (diff >= span) return Math.min(d1, d2);
  const h = span - diff;
  return Math.min(d1, d2) - h * h * 0.25 / span;
}
