/**
 * CSS Style, Gradient, Transform, and Z-Index Helpers for DOM Surface Painting
 */
export interface GradientStop {
    color: string;
    pos: number | null;
}
export interface LinearGradientSpec {
    dir: string;
    stops: GradientStop[];
}
export declare function resolveCanvasFont(style: CSSStyleDeclaration): string;
export declare function isVisibleColor(col: string | null | undefined): boolean;
export declare function extractLinearGradientSpec(bgImage: string): LinearGradientSpec | null;
export declare function buildLinearGradient(spec: LinearGradientSpec | null, left: number, top: number, right: number, bottom: number, ctx: CanvasRenderingContext2D): CanvasGradient | null;
export declare function applyElementTransform(ctx: CanvasRenderingContext2D, style: CSSStyleDeclaration, r: DOMRect): void;
export declare function getEffectiveZIndex(el: Element | null): number;
export declare function isElementBelowBgCanvas(el: Element, elZ: number, bgCanvas: HTMLCanvasElement | null, bgCanvasZ: number): boolean;
