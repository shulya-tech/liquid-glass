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
  WebGLGlassRenderer: () => WebGLGlassRenderer
});
module.exports = __toCommonJS(stdin_exports);
var import_options = require("../core/options.cjs");
var import_shaders = require("./shaders.cjs");
var import_gl_utils = require("./gl-utils.cjs");
var import_blur_pass = require("./blur-pass.cjs");
var import_hollow_geometry = require("./hollow-geometry.cjs");
class WebGLGlassRenderer {
  constructor(canvas, contextOptions = {}) {
    __publicField(this, "canvas");
    __publicField(this, "gl");
    __publicField(this, "contextLost", false);
    __publicField(this, "hasSourceTex", false);
    __publicField(this, "_onContextLost");
    __publicField(this, "_onContextRestored");
    __publicField(this, "programUnfused");
    __publicField(this, "programFused");
    __publicField(this, "quadBuffer");
    __publicField(this, "hollowBuffer");
    __publicField(this, "_hollowVerts");
    __publicField(this, "_unfusedLocs");
    __publicField(this, "_fusedLocs");
    __publicField(this, "_rectsBuf");
    __publicField(this, "_paramsBuf");
    __publicField(this, "_tintsBuf");
    __publicField(this, "sourceTex");
    __publicField(this, "sourceTexW", 0);
    __publicField(this, "sourceTexH", 0);
    __publicField(this, "lutTex");
    __publicField(this, "blurPass");
    __publicField(this, "_drawQuad", (aPos) => {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    this.canvas = canvas;
    const glOpts = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
      ...contextOptions
    };
    const tryContext = (opts) => canvas.getContext("webgl2", opts) || canvas.getContext("webgl", opts) || canvas.getContext("experimental-webgl", opts);
    this.gl = tryContext(glOpts);
    if (!this.gl) {
      throw new Error("WebGL not supported");
    }
    this._onContextLost = (e) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this._onContextRestored = () => {
      this.contextLost = false;
      this.hasSourceTex = false;
    };
    canvas.addEventListener("webglcontextlost", this._onContextLost, false);
    canvas.addEventListener("webglcontextrestored", this._onContextRestored, false);
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 0);
    this.programUnfused = (0, import_gl_utils.createProgram)(gl, import_shaders.VS_SOURCE, import_shaders.FS_SOURCE_UNFUSED);
    this.programFused = (0, import_gl_utils.createProgram)(gl, import_shaders.VS_SOURCE, import_shaders.FS_SOURCE_FUSED);
    this.blurPass = new import_blur_pass.WebGLBlurPass(gl);
    this.quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
    this.hollowBuffer = gl.createBuffer();
    this._hollowVerts = new Float32Array(24 * 2);
    this._unfusedLocs = this._getMainLocations(this.programUnfused);
    this._fusedLocs = this._getMainLocations(this.programFused);
    this._rectsBuf = new Float32Array(import_shaders.MAX_CLUSTER_ELEMENTS * 4);
    this._paramsBuf = new Float32Array(import_shaders.MAX_CLUSTER_ELEMENTS * 4);
    this._tintsBuf = new Float32Array(import_shaders.MAX_CLUSTER_ELEMENTS * 4);
    this.sourceTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this.lutTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.lutTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      256,
      2,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      (0, import_gl_utils.createLutTextureData)()
    );
  }
  _getMainLocations(prog) {
    const gl = this.gl;
    return {
      prog,
      aPos: gl.getAttribLocation(prog, "a_pos"),
      uResolution: gl.getUniformLocation(prog, "u_resolution"),
      uAreaOrigin: gl.getUniformLocation(prog, "u_areaOrigin"),
      uStageResolution: gl.getUniformLocation(prog, "u_stageResolution"),
      uSource: gl.getUniformLocation(prog, "u_source"),
      uLut: gl.getUniformLocation(prog, "u_lut"),
      uBlur: gl.getUniformLocation(prog, "u_blur"),
      uFrosted: gl.getUniformLocation(prog, "u_frosted"),
      uRim: gl.getUniformLocation(prog, "u_rim"),
      uIor: gl.getUniformLocation(prog, "u_ior"),
      uHeight: gl.getUniformLocation(prog, "u_height"),
      uFusionSpan: gl.getUniformLocation(prog, "u_fusionSpan"),
      uCount: gl.getUniformLocation(prog, "u_count"),
      uDpr: gl.getUniformLocation(prog, "u_dpr"),
      uHasFusedElements: gl.getUniformLocation(prog, "u_hasFusedElements"),
      uRects: gl.getUniformLocation(prog, "u_rects"),
      uParams: gl.getUniformLocation(prog, "u_params"),
      uTints: gl.getUniformLocation(prog, "u_tints")
    };
  }
  _drawCluster(locs, cluster, options, w, h, dpr, blurTex) {
    const gl = this.gl;
    const cOpts = cluster.options;
    const rimPx = Math.max(1, (cOpts && cOpts.rim || options.rim || 16) * dpr);
    const heightPx = ((cOpts && cOpts.height) ?? options.height ?? 18) * dpr;
    const ior = cOpts && cOpts.ior || options.ior || 1.46;
    const fusionDistance = cOpts && typeof cOpts.fusionDistance === "number" ? cOpts.fusionDistance : typeof options.fusionDistance === "number" ? options.fusionDistance : import_options.DEFAULT_FUSION_DISTANCE;
    const fusionSpan = fusionDistance * dpr;
    const clusterFrosted = (cOpts && cOpts.frosted) ?? options.frosted ?? 0;
    const cElements = cluster.elements || [];
    const count = Math.min(import_shaders.MAX_CLUSTER_ELEMENTS, cElements.length);
    gl.useProgram(locs.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTex);
    gl.uniform1i(locs.uSource, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.lutTex);
    gl.uniform1i(locs.uLut, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, blurTex);
    gl.uniform1i(locs.uBlur, 2);
    gl.uniform2f(locs.uResolution, w, h);
    gl.uniform2f(locs.uStageResolution, w, h);
    gl.uniform1f(locs.uDpr, dpr);
    gl.scissor(cluster.scissorX, cluster.scissorY, cluster.scissorW, cluster.scissorH);
    gl.uniform2f(locs.uAreaOrigin, cluster.areaOriginX || 0, cluster.areaOriginY || 0);
    gl.uniform1f(locs.uRim, rimPx);
    gl.uniform1f(locs.uIor, ior);
    gl.uniform1f(locs.uHeight, heightPx);
    gl.uniform1f(locs.uFusionSpan, fusionSpan);
    gl.uniform1f(locs.uFrosted, clusterFrosted);
    gl.uniform1f(locs.uHasFusedElements, cluster.hasFused ? 1 : 0);
    gl.uniform1f(locs.uCount, count);
    this._rectsBuf.fill(0);
    this._paramsBuf.fill(0);
    this._tintsBuf.fill(0);
    for (let i = 0; i < count; i++) {
      const el = cElements[i];
      const cx = (el.x + el.w * 0.5) * dpr;
      const cy = (el.y + el.h * 0.5) * dpr;
      const halfW = el.w * 0.5 * dpr;
      const halfH = el.h * 0.5 * dpr;
      const rad = Math.min((el.borderRadius || 0) * dpr, halfW, halfH);
      const isCircle = el.shape === "circle" || Math.abs(halfW - halfH) < 1 && Math.abs(rad - halfW) < 1;
      const base = i * 4;
      this._rectsBuf[base] = cx;
      this._rectsBuf[base + 1] = cy;
      this._rectsBuf[base + 2] = halfW;
      this._rectsBuf[base + 3] = halfH;
      this._paramsBuf[base] = rad;
      this._paramsBuf[base + 1] = isCircle ? 1 : 0;
      this._paramsBuf[base + 2] = el.fused ? 1 : 0;
      const tint = el.tint || [0, 0, 0, 0];
      this._tintsBuf[base] = tint[0] / 255;
      this._tintsBuf[base + 1] = tint[1] / 255;
      this._tintsBuf[base + 2] = tint[2] / 255;
      this._tintsBuf[base + 3] = tint[3];
    }
    gl.uniform4fv(locs.uRects, this._rectsBuf);
    gl.uniform4fv(locs.uParams, this._paramsBuf);
    gl.uniform4fv(locs.uTints, this._tintsBuf);
    let allUntinted = clusterFrosted <= 0;
    if (allUntinted) {
      for (let i = 0; i < count; i++) {
        const t = cElements[i].tint;
        if (t && t[3] > 1e-3) {
          allUntinted = false;
          break;
        }
      }
    }
    if (allUntinted && count >= 1) {
      const boxL = cluster.scissorX;
      const boxR = cluster.scissorX + cluster.scissorW;
      const boxB = h - cluster.scissorY;
      const boxT = boxB - cluster.scissorH;
      const fusionPadPx = count > 1 && cluster.hasFused ? fusionSpan * 0.72 : 0;
      const holes = (0, import_hollow_geometry.computeHollowHolesPx)(cElements, count, dpr, rimPx, fusionPadPx);
      if (holes.length > 0) {
        this._drawDisjointHollowRects(locs.aPos, w, h, boxL, boxT, boxR, boxB, holes);
        return;
      }
    }
    this._drawQuad(locs.aPos);
  }
  _drawDisjointHollowRects(aPos, w, h, bL, bT, bR, bB, holes) {
    const gl = this.gl;
    const rects = (0, import_hollow_geometry.subtractHolesFromBox)(bL, bT, bR, bB, holes);
    if (rects.length === 0) return;
    const neededFloats = rects.length * 12;
    if (this._hollowVerts.length < neededFloats) {
      this._hollowVerts = new Float32Array(neededFloats);
    }
    const v = this._hollowVerts;
    let idx = 0;
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (r.r <= r.l || r.b <= r.t) continue;
      const nx0 = r.l / w * 2 - 1;
      const nx1 = r.r / w * 2 - 1;
      const ny0 = 1 - r.t / h * 2;
      const ny1 = 1 - r.b / h * 2;
      v[idx++] = nx0;
      v[idx++] = ny0;
      v[idx++] = nx1;
      v[idx++] = ny0;
      v[idx++] = nx0;
      v[idx++] = ny1;
      v[idx++] = nx1;
      v[idx++] = ny0;
      v[idx++] = nx1;
      v[idx++] = ny1;
      v[idx++] = nx0;
      v[idx++] = ny1;
    }
    if (idx === 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.hollowBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, idx), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, idx / 2);
  }
  render({
    sourceCanvas,
    elements = [],
    clusters = null,
    options = {},
    dpr = 1,
    sourceCanvasDirty = true
  }) {
    const gl = this.gl;
    if (!gl || this.contextLost || typeof gl.isContextLost === "function" && gl.isContextLost()) {
      return;
    }
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w <= 0 || h <= 0) return;
    const clusterList = clusters && clusters.length > 0 ? clusters : elements.length > 0 ? [
      {
        elements,
        hasFused: elements.some((e) => e.fused),
        options,
        areaOriginX: 0,
        areaOriginY: 0,
        scissorX: 0,
        scissorY: 0,
        scissorW: w,
        scissorH: h
      }
    ] : [];
    if (clusterList.length === 0) {
      gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    if (sourceCanvas && (sourceCanvasDirty || !this.hasSourceTex)) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sourceTex);
      try {
        if (this.hasSourceTex && this.sourceTexW === sourceCanvas.width && this.sourceTexH === sourceCanvas.height) {
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
        } else {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
          this.sourceTexW = sourceCanvas.width;
          this.sourceTexH = sourceCanvas.height;
        }
        this.hasSourceTex = true;
      } catch {
      }
    }
    const frosted = options.frosted || 0;
    const srcW = sourceCanvas ? sourceCanvas.width : w;
    const srcH = sourceCanvas ? sourceCanvas.height : h;
    this.blurPass.render(
      w,
      h,
      srcW,
      srcH,
      frosted,
      dpr,
      this.sourceTex,
      sourceCanvasDirty,
      clusterList,
      this._drawQuad
    );
    const blurTex = frosted > 0 && this.blurPass.fboHalfB ? this.blurPass.fboHalfB.tex : this.sourceTex;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.SCISSOR_TEST);
    for (let cIdx = 0; cIdx < clusterList.length; cIdx++) {
      const cluster = clusterList[cIdx];
      if (cluster.scissorW <= 0 || cluster.scissorH <= 0) continue;
      const cOpts = cluster.options;
      const fusionDistance = cOpts && typeof cOpts.fusionDistance === "number" ? cOpts.fusionDistance : typeof options.fusionDistance === "number" ? options.fusionDistance : import_options.DEFAULT_FUSION_DISTANCE;
      const count = Math.min(import_shaders.MAX_CLUSTER_ELEMENTS, (cluster.elements || []).length);
      const useFused = cluster.hasFused && count > 1 && fusionDistance * dpr > 1e-3;
      const locs = useFused ? this._fusedLocs : this._unfusedLocs;
      this._drawCluster(locs, cluster, options, w, h, dpr, blurTex);
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
  }
  destroy() {
    if (this.canvas) {
      if (this._onContextLost) this.canvas.removeEventListener("webglcontextlost", this._onContextLost);
      if (this._onContextRestored) {
        this.canvas.removeEventListener("webglcontextrestored", this._onContextRestored);
      }
    }
    if (!this.gl) return;
    const gl = this.gl;
    this.blurPass.destroy();
    if (this.quadBuffer) gl.deleteBuffer(this.quadBuffer);
    if (this.hollowBuffer) gl.deleteBuffer(this.hollowBuffer);
    if (this.sourceTex) gl.deleteTexture(this.sourceTex);
    if (this.lutTex) gl.deleteTexture(this.lutTex);
    if (this.programUnfused) gl.deleteProgram(this.programUnfused);
    if (this.programFused) gl.deleteProgram(this.programFused);
    this.gl = null;
  }
}
