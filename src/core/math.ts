/**
 * Optical Mathematics & Signed Distance Fields (SDF)
 * Pure, deterministic mathematical evaluation functions
 */

/**
 * Fast linear interpolation from a 256-entry precomputed Float32Array table
 */
export function sampleTable(table: Float32Array, u: number): number {
  if (u <= 0) return table[0];
  if (u >= 1) return table[255];
  const pos = u * 255.0;
  const idx = pos | 0;
  if (idx >= 255) return table[255];
  const frac = pos - idx;
  return table[idx] + (table[idx + 1] - table[idx]) * frac;
}

/**
 * Empirical boundary distance (SDF) for a rounded rectangle
 */
export function evalRoundedRect(
  px: number,
  py: number,
  halfW: number,
  halfH: number,
  rad: number
): number {
  const r = Math.min(rad, halfW, halfH);
  const qx = Math.abs(px) - halfW + r;
  const qy = Math.abs(py) - halfH + r;
  return (
    Math.min(Math.max(qx, qy), 0.0) +
    Math.hypot(Math.max(qx, 0.0), Math.max(qy, 0.0)) -
    r
  );
}

/**
 * Empirical boundary distance (SDF) for a circle
 */
export function evalCircle(px: number, py: number, r: number): number {
  return Math.hypot(px, py) - r;
}

/**
 * Smooth quadratic minimum matching empirical _T3 bridge calibration
 */
export function blendSurfaces(d1: number, d2: number, span: number): number {
  if (span <= 0.001) return Math.min(d1, d2);
  const diff = Math.abs(d1 - d2);
  if (diff >= span) return Math.min(d1, d2);
  const h = span - diff;
  return Math.min(d1, d2) - (h * h * 0.25) / span;
}
