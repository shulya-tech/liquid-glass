/**
 * 2D Canvas Empirical Optical Look-Up Table (LUT) Generator
 * Computes per-pixel displacement maps, fresnel glints, rim indices, and top sheen
 */
import type { LiquidGlassOptions } from '../core/types';
export interface ElementLUT {
    w: number;
    h: number;
    rad: number;
    offsets: Int16Array;
    dispMap: Float32Array;
    glints: Uint8Array;
    alphas: Uint8Array;
    topSheen: Uint8Array;
    rimIndices: Uint32Array;
}
export declare function buildElementLUT(w: number, h: number, rad: number, rawOptions?: LiquidGlassOptions, dpr?: number): ElementLUT;
export declare function buildOpticalMapURI(width: number, height: number, borderRadius: number, rawOptions?: LiquidGlassOptions): {
    lut: ElementLUT;
    scale: number;
};
