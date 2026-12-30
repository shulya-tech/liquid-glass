/**
 * WebGL Helper Utilities
 * Shader compilation, program linking, and optical LUT texture generation
 */
export declare function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader;
export declare function createProgram(gl: WebGLRenderingContext, vsSource: string, fsSource: string): WebGLProgram;
export declare function createLutTextureData(): Uint8Array;
