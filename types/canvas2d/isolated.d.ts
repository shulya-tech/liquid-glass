/**
 * Fast Isolated Lens Renderer (2D Canvas fallback)
 */
export interface IsolatedStageContexts {
    stageCtx: CanvasRenderingContext2D | null;
    blurCtx?: CanvasRenderingContext2D | null;
}
export declare function renderIsolatedController(ctrl: any, rect: {
    left: number;
    top: number;
    width: number;
    height: number;
}, { stageCtx, blurCtx }: IsolatedStageContexts): void;
