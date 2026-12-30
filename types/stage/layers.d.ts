/**
 * Stage Buffers, Fixed WebGL z-Layers, and Body Background Helpers
 */
import { type ZLayerEntry } from './state';
export declare function getBodyBg(): string;
export declare function ensureStageBuffers(customDpr?: number, frosted?: number, domPadY?: number): boolean;
export declare function isWebGLActive(): boolean;
export declare function ensureZLayer(zIndex: number, bufW: number, bufH: number): ZLayerEntry | null;
