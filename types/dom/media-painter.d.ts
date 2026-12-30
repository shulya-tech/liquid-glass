/**
 * Text Line Extraction, Image (<img>) & Inline SVG Painters for DOM Surface Caching
 */
export interface TextLine {
    text: string;
    rect: {
        left: number;
        top: number;
        right: number;
        bottom: number;
        width: number;
        height: number;
    };
}
export declare function getLinesFromTextNode(textNode: Node, range: Range, parentRect: DOMRect, fontSize: number): TextLine[];
export declare function drawImageElement(ctx: CanvasRenderingContext2D, img: HTMLImageElement, r: DOMRect, style: CSSStyleDeclaration): void;
export declare function drawSvgElement(ctx: CanvasRenderingContext2D, svg: Element, r: DOMRect, style: CSSStyleDeclaration): void;
