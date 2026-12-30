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
  compileShader: () => compileShader,
  createLutTextureData: () => createLutTextureData,
  createProgram: () => createProgram
});
module.exports = __toCommonJS(stdin_exports);
var import_tables = require("../tables.cjs");
function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Failed to create WebGL shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile failed: ${info}`);
  }
  return shader;
}
function createProgram(gl, vsSource, fsSource) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  const prog = gl.createProgram();
  if (!prog) throw new Error("Failed to create WebGL program");
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link failed: ${info}`);
  }
  return prog;
}
function createLutTextureData() {
  const data = new Uint8Array(256 * 2 * 4);
  const row1Offset = 256 * 4;
  for (let i = 0; i < 256; i++) {
    const r = Math.min(255, Math.max(0, Math.round(import_tables._T0[i] / 3 * 255)));
    const g = Math.min(255, Math.max(0, Math.round(import_tables._T1[i])));
    const b = Math.min(255, Math.max(0, Math.round(import_tables._T2[i] / 32 * 255)));
    const a = Math.min(255, Math.max(0, Math.round(import_tables._T4[i] / 0.025 * 255)));
    const idx = i * 4;
    data[idx] = r;
    data[idx + 1] = g;
    data[idx + 2] = b;
    data[idx + 3] = a;
    const s = Math.min(255, Math.max(0, Math.round(import_tables._S0[i] * 255)));
    data[row1Offset + idx] = s;
    data[row1Offset + idx + 1] = s;
    data[row1Offset + idx + 2] = s;
    data[row1Offset + idx + 3] = 255;
  }
  return data;
}
