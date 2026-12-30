/**
 * Scissor-bounded Two-Pass Separable Blur at W/2 for WebGLGlassRenderer
 */

import { _B0, _B1, _B2 } from '../tables';
import { VS_SOURCE, DOWNSAMPLE_FS, SEPARABLE_BLUR_FS } from './shaders';
import { createProgram } from './gl-utils';

export interface BlurFbo {
  tex: WebGLTexture | null;
  fbo: WebGLFramebuffer | null;
  w: number;
  h: number;
}

export interface BlurClusterBox {
  scissorX: number;
  scissorY: number;
  scissorW: number;
  scissorH: number;
  options?: { frosted?: number };
}

export class WebGLBlurPass {
  private gl: WebGLRenderingContext;
  private downsampleProgram: WebGLProgram;
  private blurProgram: WebGLProgram;
  private aPosDown: number;
  private aPosBlur: number;
  private uDownsampleImage: WebGLUniformLocation | null;
  private uDownsampleHalfPixel: WebGLUniformLocation | null;
  private uBlurImage: WebGLUniformLocation | null;
  private uBlurDir: WebGLUniformLocation | null;
  private uK0: WebGLUniformLocation | null;
  private uK1: WebGLUniformLocation | null;
  private uK2: WebGLUniformLocation | null;
  private uK3: WebGLUniformLocation | null;

  public fboHalfA: BlurFbo | null = null;
  public fboHalfB: BlurFbo | null = null;
  private w = 0;
  private h = 0;
  private lastFrosted = -1;
  private lastDpr = -1;
  private blurSx = 0;
  private blurSy = 0;
  private blurSw = 0;
  private blurSh = 0;

  constructor(gl: WebGLRenderingContext) {
    this.gl = gl;
    this.downsampleProgram = createProgram(gl, VS_SOURCE, DOWNSAMPLE_FS);
    this.blurProgram = createProgram(gl, VS_SOURCE, SEPARABLE_BLUR_FS);
    this.aPosDown = gl.getAttribLocation(this.downsampleProgram, 'a_pos');
    this.aPosBlur = gl.getAttribLocation(this.blurProgram, 'a_pos');

    this.uDownsampleImage = gl.getUniformLocation(this.downsampleProgram, 'u_image');
    this.uDownsampleHalfPixel = gl.getUniformLocation(this.downsampleProgram, 'u_halfPixel');
    this.uBlurImage = gl.getUniformLocation(this.blurProgram, 'u_image');
    this.uBlurDir = gl.getUniformLocation(this.blurProgram, 'u_dir');
    this.uK0 = gl.getUniformLocation(this.blurProgram, 'u_k0');
    this.uK1 = gl.getUniformLocation(this.blurProgram, 'u_k1');
    this.uK2 = gl.getUniformLocation(this.blurProgram, 'u_k2');
    this.uK3 = gl.getUniformLocation(this.blurProgram, 'u_k3');
  }

  ensureBuffers(w: number, h: number): void {
    if (this.fboHalfB && this.w === w && this.h === h) return;
    this.destroyBuffers();
    const gl = this.gl;
    this.w = w;
    this.h = h;

    const createFbo = (width: number, height: number): BlurFbo => {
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

  destroyBuffers(): void {
    const gl = this.gl;
    const destroyFbo = (t: BlurFbo | null) => {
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

  render(
    w: number,
    h: number,
    srcW: number,
    srcH: number,
    frosted: number,
    dpr: number,
    sourceTex: WebGLTexture | null,
    sourceCanvasDirty: boolean,
    clusterList: BlurClusterBox[],
    drawQuad: (aPos: number) => void
  ): void {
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
      const cf = c.options && typeof c.options.frosted === 'number' ? c.options.frosted : frosted;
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
    const blurNeeded =
      sw > 0 &&
      sh > 0 &&
      (sourceCanvasDirty ||
        this.lastFrosted !== frosted ||
        this.lastDpr !== dpr ||
        this.blurSx !== minSx ||
        this.blurSy !== minSy ||
        this.blurSw !== sw ||
        this.blurSh !== sh);

    if (!blurNeeded) return;

    this.lastFrosted = frosted;
    this.lastDpr = dpr;
    this.blurSx = minSx;
    this.blurSy = minSy;
    this.blurSw = sw;
    this.blurSh = sh;
    const kernel = frosted <= 8 ? _B0 : frosted <= 17 ? _B1 : _B2;

    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(minSx, minSy, sw, sh);

    // Pass 1: Downsample Full -> W/2 (fboHalfB)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboHalfB.fbo);
    gl.viewport(0, 0, hw, hh);
    gl.useProgram(this.downsampleProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sourceTex);
    gl.uniform1i(this.uDownsampleImage, 0);
    gl.uniform2f(this.uDownsampleHalfPixel, 0.5 / srcW, 0.5 / srcH);
    drawQuad(this.aPosDown);

    // Pass 2: Horizontal separable blur (fboHalfB -> fboHalfA)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboHalfA.fbo);
    gl.useProgram(this.blurProgram);
    gl.bindTexture(gl.TEXTURE_2D, this.fboHalfB.tex);
    gl.uniform1i(this.uBlurImage, 0);
    gl.uniform2f(this.uBlurDir, 1.0 / hw, 0.0);
    gl.uniform4f(this.uK0, kernel[0], kernel[1], kernel[2], kernel[3]);
    gl.uniform4f(this.uK1, kernel[4], kernel[5], kernel[6], kernel[7]);
    gl.uniform4f(this.uK2, kernel[8], kernel[9], kernel[10], kernel[11]);
    gl.uniform4f(this.uK3, kernel[12], kernel[13], kernel[14], kernel[15]);
    drawQuad(this.aPosBlur);

    // Pass 3: Vertical separable blur (fboHalfA -> fboHalfB)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboHalfB.fbo);
    gl.bindTexture(gl.TEXTURE_2D, this.fboHalfA.tex);
    gl.uniform2f(this.uBlurDir, 0.0, 1.0 / hh);
    drawQuad(this.aPosBlur);

    gl.disable(gl.SCISSOR_TEST);
  }

  destroy(): void {
    this.destroyBuffers();
    if (this.downsampleProgram) this.gl.deleteProgram(this.downsampleProgram);
    if (this.blurProgram) this.gl.deleteProgram(this.blurProgram);
  }
}
