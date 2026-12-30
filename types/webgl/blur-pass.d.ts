/**
 * Scissor-bounded Two-Pass Separable Blur at W/2 for WebGLGlassRenderer
 */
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
    options?: {
        frosted?: number;
    };
}
export declare class WebGLBlurPass {
    private gl;
    private downsampleProgram;
    private blurProgram;
    private aPosDown;
    private aPosBlur;
    private uDownsampleImage;
    private uDownsampleHalfPixel;
    private uBlurImage;
    private uBlurDir;
    private uK0;
    private uK1;
    private uK2;
    private uK3;
    fboHalfA: BlurFbo | null;
    fboHalfB: BlurFbo | null;
    private w;
    private h;
    private lastFrosted;
    private lastDpr;
    private blurSx;
    private blurSy;
    private blurSw;
    private blurSh;
    constructor(gl: WebGLRenderingContext);
    ensureBuffers(w: number, h: number): void;
    destroyBuffers(): void;
    render(w: number, h: number, srcW: number, srcH: number, frosted: number, dpr: number, sourceTex: WebGLTexture | null, sourceCanvasDirty: boolean, clusterList: BlurClusterBox[], drawQuad: (aPos: number) => void): void;
    destroy(): void;
}
