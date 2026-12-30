/**
 * Stage Orchestrator: Rendering Loop, Visibility Observer, and Global Event Listeners
 */
import type { LiquidGlassControllerLike } from '../core/types';
export declare function setUseWebGL(): void;
export declare function observeControllerVisibility(ctrl: LiquidGlassControllerLike): void;
export declare function unobserveControllerVisibility(ctrl: LiquidGlassControllerLike): void;
export declare function scheduleStageRedraw(dirty?: boolean): void;
export declare function redrawStageNow(dirty?: boolean): void;
export declare function attachGlobalStageListeners(): void;
