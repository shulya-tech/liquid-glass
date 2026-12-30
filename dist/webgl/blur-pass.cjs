var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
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
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
var stdin_exports = {};
__export(stdin_exports, {
  WebGLBlurPass: () => WebGLBlurPass
});
module.exports = __toCommonJS(stdin_exports);
var import_tables = require("../tables.cjs");
var import_shaders = require("./shaders.cjs");
var import_gl_utils = require("./gl-utils.cjs");
class WebGLBlurPass {
  constructor(gl) {
    __publicField(this, "gl");
    __publicField(this, "downsampleProgram");
    __publicField(this, "blurProgram");
    __publicField(this, "aPosDown");
    __publicField(this, "aPosBlur");
    __publicField(this, "uDownsampleImage");
    __publicField(this, "uDownsampleHalfPixel");
    __publicField(this, "uBlurImage");
    __publicField(this, "uBlurDir");
    __publicField(this, "uK0");
    __publicField(this, "uK1");
    __publicField(this, "uK2");
    __publicField(this, "uK3");
    __publicField(this, "fboHalfA", null);
    __publicField(this, "fboHalfB", null);
    __publicField(this, "w", 0);
    __publicField(this, "h", 0);
    __publicField(this, "lastFrosted", -1);
    __publicField(this, "lastDpr", -1);
    __publicField(this, "blurSx", 0);
    __publicField(this, "blurSy", 0);
    __publicField(this, "blurSw", 0);
    __publicField(this, "blurSh", 0);
    this.gl = gl;
    this.downsampleProgram = (0, import_gl_utils.createProgram)(gl, import_shaders.VS_SOURCE, import_shaders.DOWNSAMPLE_FS);
    this.blurProgram = (0, import_gl_utils.createProgram)(gl, import_shaders.VS_SOURCE, import_shaders.SEPARABLE_BLUR_FS);
    this.aPosDown = gl.getAttribLocation(this.downsampleProgram, "a_pos");
    this.aPosBlur = gl.getAttribLocation(this.blurProgram, "a_pos");
    this.uDownsampleImage = gl.getUniformLocation(this.downsampleProgram, "u_image");
    this.uDownsampleHalfPixel = gl.getUniformLocation(this.downsampleProgram, "u_halfPixel");
    this.uBlurImage = gl.getUniformLocation(this.blurProgram, "u_image");
    this.uBlurDir = gl.getUniformLocation(this.blurProgram, "u_dir");
    this.uK0 = gl.getUniformLocation(this.blurProgram, "u_k0");
    this.uK1 = gl.getUniformLocation(this.blurProgram, "u_k1");
    this.uK2 = gl.getUniformLocation(this.blurProgram, "u_k2");
    this.uK3 = gl.getUniformLocation(this.blurProgram, "u_k3");
  }
  ensureBuffers(w, h) {
    if (this.fboHalfB && this.w === w && this.h === h) return;
    this.destroyBuffers();
    const gl = this.gl;
    this.w = w;
    this.h = h;
    const createFbo = (width, height) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fbo, w: width, h: height };
    };
    const hw = Math.max(16, Math.floor(w / 2));
    const hh = Math.max(16, Math.floor(h / 2));
    this.fboHalfA = createFbo(hw, hh);
    this.fboHalfB = createFbo(hw, hh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  destroyBuffers() {
    const gl = this.gl;
    const destroyFbo = (t) => {
      if (!t) return;
      if (t.fbo) gl.deleteFramebuffer(t.fbo);
      if (t.tex) gl.deleteTexture(t.tex);
    };
    destroyFbo(this.fboHalfA);
    destroyFbo(this.fboHalfB);
    this.fboHalfA = null;
    this.fboHalfB = null;
    this.w = 0;
    this.h = 0;
    this.lastFrosted = -1;
    this.lastDpr = -1;
  }
  render(w, h, srcW, srcH, frosted, dpr, sourceTex, sourceCanvasDirty, clusterList, drawQuad) {
    if (frosted <= 0) return;
    this.ensureBuffers(w, h);
    if (!this.fboHalfA || !this.fboHalfB) return;
    const gl = this.gl;
    const hw = this.fboHalfA.w;
    const hh = this.fboHalfA.h;
    let minSx = hw;
    let minSy = hh;
    let maxSx = 0;
    let maxSy = 0;
    const padH = Math.ceil(20 * dpr);
    for (let i = 0; i < clusterList.length; i++) {
      const c = clusterList[i];
      if (c.scissorW <= 0 || c.scissorH <= 0) continue;
      const cf = c.options && typeof c.options.frosted === "number" ? c.options.frosted : frosted;
      if (cf <= 0) continue;
      const x0 = Math.max(0, Math.floor(c.scissorX * 0.5) - padH);
      const y0 = Math.max(0, hh - Math.ceil((c.scissorY + c.scissorH) * 0.5) - padH);
      const x1 = Math.min(hw, Math.ceil((c.scissorX + c.scissorW) * 0.5) + padH);
      const y1 = Math.min(hh, hh - Math.floor(c.scissorY * 0.5) + padH);
      if (x0 < minSx) minSx = x0;
      if (y0 < minSy) minSy = y0;
      if (x1 > maxSx) maxSx = x1;
      if (y1 > maxSy) maxSy = y1;
    }
    const sw = maxSx - minSx;
    const sh = maxSy - minSy;
    const blurNeeded = sw > 0 && sh > 0 && (sourceCanvasDirty || this.lastFrosted !== frosted || this.lastDpr !== dpr || this.blurSx !== minSx || this.blurSy !== minSy || this.blurSw !== sw || this.blurSh !== sh);
    if (!blurNeeded) return;
    this.lastFrosted = frosted;
    this.lastDpr = dpr;
    this.blurSx = minSx;
    this.blurSy = minSy;
    this.blurSw = sw;
    this.blurSh = sh;
    const kernel = frosted <= 8 ? import_tables._B0 : frosted <= 17 ? import_tables._B1 : import_tables._B2;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(minSx, minSy, sw, sh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboHalfB.fbo);
    gl.viewport(0, 0, hw, hh);
    gl.useProgram(this.downsampleProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sourceTex);
    gl.uniform1i(this.uDownsampleImage, 0);
    gl.uniform2f(this.uDownsampleHalfPixel, 0.5 / srcW, 0.5 / srcH);
    drawQuad(this.aPosDown);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboHalfA.fbo);
    gl.useProgram(this.blurProgram);
    gl.bindTexture(gl.TEXTURE_2D, this.fboHalfB.tex);
    gl.uniform1i(this.uBlurImage, 0);
    gl.uniform2f(this.uBlurDir, 1 / hw, 0);
    gl.uniform4f(this.uK0, kernel[0], kernel[1], kernel[2], kernel[3]);
    gl.uniform4f(this.uK1, kernel[4], kernel[5], kernel[6], kernel[7]);
    gl.uniform4f(this.uK2, kernel[8], kernel[9], kernel[10], kernel[11]);
    gl.uniform4f(this.uK3, kernel[12], kernel[13], kernel[14], kernel[15]);
    drawQuad(this.aPosBlur);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboHalfB.fbo);
    gl.bindTexture(gl.TEXTURE_2D, this.fboHalfA.tex);
    gl.uniform2f(this.uBlurDir, 0, 1 / hh);
    drawQuad(this.aPosBlur);
    gl.disable(gl.SCISSOR_TEST);
  }
  destroy() {
    this.destroyBuffers();
    if (this.downsampleProgram) this.gl.deleteProgram(this.downsampleProgram);
    if (this.blurProgram) this.gl.deleteProgram(this.blurProgram);
  }
}
