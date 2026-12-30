var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var stdin_exports = {};
__export(stdin_exports, {
  DOWNSAMPLE_FS: () => import_shaders.DOWNSAMPLE_FS,
  FS_SOURCE: () => import_shaders.FS_SOURCE,
  FS_SOURCE_FUSED: () => import_shaders.FS_SOURCE_FUSED,
  FS_SOURCE_UNFUSED: () => import_shaders.FS_SOURCE_UNFUSED,
  MAX_CLUSTER_ELEMENTS: () => import_shaders.MAX_CLUSTER_ELEMENTS,
  SEPARABLE_BLUR_FS: () => import_shaders.SEPARABLE_BLUR_FS,
  VS_SOURCE: () => import_shaders.VS_SOURCE,
  WebGLBlurPass: () => import_blur_pass.WebGLBlurPass,
  WebGLGlassRenderer: () => import_renderer.WebGLGlassRenderer,
  compileShader: () => import_gl_utils.compileShader,
  createLutTextureData: () => import_gl_utils.createLutTextureData,
  createProgram: () => import_gl_utils.createProgram
});
module.exports = __toCommonJS(stdin_exports);
var import_renderer = require("./webgl/renderer.cjs");
var import_blur_pass = require("./webgl/blur-pass.cjs");
var import_gl_utils = require("./webgl/gl-utils.cjs");
var import_shaders = require("./webgl/shaders.cjs");
