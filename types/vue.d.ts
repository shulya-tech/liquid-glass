/**
 * Vue 3 Adapter for Liquid Glass UI (Component + v-liquid-glass Directive)
 */
import { type App, type Directive } from 'vue';
import { LiquidGlassController } from './core';
import type { LiquidGlassOptions } from './core';
type VueGlassElement = HTMLElement & {
    __liquidGlass?: LiquidGlassController;
};
export declare const vLiquidGlass: Directive<VueGlassElement, LiquidGlassOptions | undefined>;
export declare const LiquidGlass: import("vue").DefineComponent<import("vue").ExtractPropTypes<{
    rim: {
        type: NumberConstructor;
        default: number;
    };
    ior: {
        type: NumberConstructor;
        default: number;
    };
    height: {
        type: NumberConstructor;
        default: number;
    };
    frosted: {
        type: NumberConstructor;
        default: number;
    };
    fusionDistance: {
        type: NumberConstructor;
        default: number;
    };
    zIndex: {
        type: NumberConstructor;
        default: undefined;
    };
    enabled: {
        type: BooleanConstructor;
        default: boolean;
    };
    dpr: {
        type: NumberConstructor;
        default: number;
    };
    domCachePad: {
        type: NumberConstructor;
        default: number;
    };
    tag: {
        type: StringConstructor;
        default: string;
    };
}>, () => import("vue").VNode<import("vue").RendererNode, import("vue").RendererElement, {
    [key: string]: any;
}>, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<import("vue").ExtractPropTypes<{
    rim: {
        type: NumberConstructor;
        default: number;
    };
    ior: {
        type: NumberConstructor;
        default: number;
    };
    height: {
        type: NumberConstructor;
        default: number;
    };
    frosted: {
        type: NumberConstructor;
        default: number;
    };
    fusionDistance: {
        type: NumberConstructor;
        default: number;
    };
    zIndex: {
        type: NumberConstructor;
        default: undefined;
    };
    enabled: {
        type: BooleanConstructor;
        default: boolean;
    };
    dpr: {
        type: NumberConstructor;
        default: number;
    };
    domCachePad: {
        type: NumberConstructor;
        default: number;
    };
    tag: {
        type: StringConstructor;
        default: string;
    };
}>> & Readonly<{}>, {
    rim: number;
    ior: number;
    height: number;
    frosted: number;
    fusionDistance: number;
    zIndex: number;
    enabled: boolean;
    dpr: number;
    domCachePad: number;
    tag: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, true, {}, any>;
export declare const LiquidGlassPlugin: {
    install(app: App): void;
};
export { LiquidGlassController, createLiquidGlass, autoMount, OPTICAL_DEFAULTS, OPTICAL_LIMITS, scheduleStageRedraw, redrawStageNow, setUseWebGL, isWebGLActive } from './core';
export type { LiquidGlassOptions, OpticalOptions } from './core';
export default LiquidGlass;
