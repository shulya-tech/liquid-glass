/**
 * WebGL Helper Utilities
 * Shader compilation, program linking, and optical LUT texture generation
 */

const { _T0, _T1, _T2, _T4, _S0 } = require('../tables.cjs');

/**
 * Compiles a WebGL shader from GLSL source
 * @param {WebGLRenderingContext} gl
 * @param {number} type - gl.VERTEX_SHADER or gl.FRAGMENT_SHADER
 * @param {string} source - GLSL source code
 * @returns {WebGLShader}
 */
exports.compileShader = function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile failed: ${info}`);
  }
  return shader;
}

/**
 * Creates and links a WebGL program from vertex and fragment shaders
 * @param {WebGLRenderingContext} gl
 * @param {string} vsSource - Vertex shader GLSL
 * @param {string} fsSource - Fragment shader GLSL
 * @returns {WebGLProgram}
 */
exports.createProgram = function createProgram(gl, vsSource, fsSource) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  const prog = gl.createProgram();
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

/**
 * Packs precomputed empirical tables into a 256x2 RGBA8 LUT texture buffer:
 * Row 0 (v=0.25): _T0 (Fresnel gain), _T1 (Edge glint), _T2 (Top sheen), _T4 (Chromatic dispersion)
 * Row 1 (v=0.75): _S0 (Precomputed shadow attenuation profile)
 * @returns {Uint8Array} Packed 2048-byte RGBA buffer
 */
exports.createLutTextureData = function createLutTextureData() {
  const data = new Uint8Array(256 * 2 * 4);
  const row1Offset = 256 * 4;
  for (let i = 0; i < 256; i++) {
    const r = Math.min(255, Math.max(0, Math.round((_T0[i] / 3.0) * 255)));
    const g = Math.min(255, Math.max(0, Math.round(_T1[i])));
    const b = Math.min(255, Math.max(0, Math.round((_T2[i] / 32.0) * 255)));
    const a = Math.min(255, Math.max(0, Math.round((_T4[i] / 0.025) * 255)));
    const idx = i * 4;
    data[idx] = r;
    data[idx + 1] = g;
    data[idx + 2] = b;
    data[idx + 3] = a;

    const s = Math.min(255, Math.max(0, Math.round(_S0[i] * 255)));
    data[row1Offset + idx] = s;
    data[row1Offset + idx + 1] = s;
    data[row1Offset + idx + 2] = s;
    data[row1Offset + idx + 3] = 255;
  }
  return data;
}
