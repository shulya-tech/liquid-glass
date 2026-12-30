/**
 * Optical Mathematics & Signed Distance Fields (SDF)
 * Pure, deterministic mathematical evaluation functions
 */
/**
 * Fast linear interpolation from a 256-entry precomputed Float32Array table
 */
export declare function sampleTable(table: Float32Array, u: number): number;
/**
 * Empirical boundary distance (SDF) for a rounded rectangle
 */
export declare function evalRoundedRect(px: number, py: number, halfW: number, halfH: number, rad: number): number;
/**
 * Empirical boundary distance (SDF) for a circle
 */
export declare function evalCircle(px: number, py: number, r: number): number;
/**
 * Smooth quadratic minimum matching empirical _T3 bridge calibration
 */
export declare function blendSurfaces(d1: number, d2: number, span: number): number;
