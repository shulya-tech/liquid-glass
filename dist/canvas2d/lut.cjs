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
  buildElementLUT: () => buildElementLUT,
  buildOpticalMapURI: () => buildOpticalMapURI
});
module.exports = __toCommonJS(stdin_exports);
var import_tables = require("../tables.cjs");
var import_options = require("../core/options.cjs");
var import_math = require("../core/math.cjs");
function buildElementLUT(w, h, rad, rawOptions = {}, dpr = 1) {
  const options = (0, import_options.normalizeOptions)(rawOptions);
  const total = w * h;
  const offsets = new Int16Array(total * 2);
  const dispMap = new Float32Array(total);
  const glints = new Uint8Array(total);
  const alphas = new Uint8Array(total);
  const topSheen = new Uint8Array(total);
  const rimList = [];
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const rimPx = Math.max(1, options.rim * dpr);
  const ior = options.ior;
  const heightPx = options.height * dpr;
  const rPx = Math.min(rad * dpr, halfW, halfH);
  const innerSafeX = Math.max(0, halfW - rPx - rimPx - 2);
  const innerSafeY = Math.max(0, halfH - rPx - rimPx - 2);
  const maxShift = rimPx * 1.25;
  for (let y = 0; y < h; y++) {
    const py = y - halfH;
    const isSafeY = Math.abs(py) < innerSafeY;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const px = x - halfW;
      const idx = row + x;
      if (isSafeY && Math.abs(px) < innerSafeX) {
        alphas[idx] = 255;
        continue;
      }
      const d = (0, import_math.evalRoundedRect)(px, py, halfW, halfH, rPx);
      if (d > 1) continue;
      const alpha = Math.max(0, Math.min(1, 0.5 - d));
      alphas[idx] = Math.round(alpha * 255);
      if (d < 0) {
        const innerDist = -d;
        if (innerDist < rimPx) {
          const u = innerDist / rimPx;
          const gain = (0, import_math.sampleTable)(import_tables._T0, u);
          dispMap[idx] = (0, import_math.sampleTable)(import_tables._T4, u);
          const dx = (0, import_math.evalRoundedRect)(px + 1, py, halfW, halfH, rPx) - (0, import_math.evalRoundedRect)(px - 1, py, halfW, halfH, rPx);
          const dy = (0, import_math.evalRoundedRect)(px, py + 1, halfW, halfH, rPx) - (0, import_math.evalRoundedRect)(px, py - 1, halfW, halfH, rPx);
          const len = Math.hypot(dx, dy) + 1e-6;
          const gx = dx / len;
          const gy = dy / len;
          const rawShift = gain * (ior - 1) * heightPx;
          const shift = Math.min(maxShift, rawShift);
          offsets[idx * 2] = Math.round(-gx * shift);
          offsets[idx * 2 + 1] = Math.round(-gy * shift);
          if (gy < -0.2) {
            topSheen[idx] = Math.round((0, import_math.sampleTable)(import_tables._T2, u) * -gy);
          }
          rimList.push(idx);
        }
      } else {
        rimList.push(idx);
      }
      const absD = Math.abs(d);
      if (absD < 3) {
        glints[idx] = Math.round((0, import_math.sampleTable)(import_tables._T1, absD * 0.33));
      }
    }
  }
  return {
    w,
    h,
    rad: rPx,
    offsets,
    dispMap,
    glints,
    alphas,
    topSheen,
    rimIndices: new Uint32Array(rimList)
  };
}
function buildOpticalMapURI(width, height, borderRadius, rawOptions = {}) {
  const lut = buildElementLUT(
    Math.max(16, Math.round(width)),
    Math.max(16, Math.round(height)),
    borderRadius,
    rawOptions,
    1
  );
  return { lut, scale: 1 };
}
