/**
 * DOM, Canvas & Device Inspection Utilities
 */
import type { RgbaTuple } from './types';
export declare function hasLiveBackgroundCanvas(): boolean;
export declare function parseCssRgba(str: string | null | undefined): RgbaTuple;
export declare function getReadableFillColor(bgCol: string, fallback?: string): string;
export declare function getReadableStrokeColor(borderCol: string, fallback?: string): string;
export declare function isMobileDevice(): boolean;
export declare function isSafariBrowser(): boolean;
export declare function isIOSDevice(): boolean;
export declare function getDevicePixelRatio(customDpr?: number, frosted?: number): number;
export declare function checkCanvasFilterBlur(): boolean;
export declare function getRectDistance(r1: {
    left: number;
    top: number;
    width: number;
    height: number;
}, r2: {
    left: number;
    top: number;
    width: number;
    height: number;
}): number;
export declare function areRectsTouching(r1: {
    left: number;
    top: number;
    width: number;
    height: number;
}, r2: {
    left: number;
    top: number;
    width: number;
    height: number;
}, threshold?: number): boolean;
