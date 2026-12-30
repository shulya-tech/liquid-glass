/**
 * WebGL GLSL ES 1.00 Shaders
 * Mobile-compliant, Dual-Kawase Down/Up filters,
 * Analytical SDF + Dual-Number Gradient + Maslov LogSumExp Smooth Union,
 * and LUT-protected optical refraction compositor.
 */
export declare const MAX_CLUSTER_ELEMENTS = 24;
export declare const VS_SOURCE = "\nattribute vec2 a_pos;\nvarying vec2 v_uv;\nvoid main() {\n  v_uv = a_pos * 0.5 + 0.5;\n  gl_Position = vec4(a_pos, 0.0, 1.0);\n}\n";
export declare const DOWNSAMPLE_FS = "\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n\nvarying vec2 v_uv;\nuniform sampler2D u_image;\nuniform vec2 u_halfPixel;\n\nvoid main() {\n  mediump vec4 sum = texture2D(u_image, v_uv - u_halfPixel);\n  sum += texture2D(u_image, v_uv + vec2(u_halfPixel.x, -u_halfPixel.y));\n  sum += texture2D(u_image, v_uv + vec2(-u_halfPixel.x, u_halfPixel.y));\n  sum += texture2D(u_image, v_uv + u_halfPixel);\n  gl_FragColor = sum * 0.25;\n}\n";
export declare const SEPARABLE_BLUR_FS = "\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n\nvarying vec2 v_uv;\nuniform sampler2D u_image;\nuniform vec2 u_dir;\nuniform vec4 u_k0;\nuniform vec4 u_k1;\nuniform vec4 u_k2;\nuniform vec4 u_k3;\n\nvoid main() {\n  mediump vec4 sum = texture2D(u_image, v_uv) * u_k0.y;\n  vec2 o1 = u_dir * u_k0.z;\n  vec2 o2 = u_dir * u_k1.x;\n  vec2 o3 = u_dir * u_k1.z;\n  vec2 o4 = u_dir * u_k2.x;\n  vec2 o5 = u_dir * u_k2.z;\n  vec2 o6 = u_dir * u_k3.x;\n  vec2 o7 = u_dir * u_k3.z;\n  sum += (texture2D(u_image, clamp(v_uv + o1, 0.0, 1.0)) + texture2D(u_image, clamp(v_uv - o1, 0.0, 1.0))) * u_k0.w;\n  sum += (texture2D(u_image, clamp(v_uv + o2, 0.0, 1.0)) + texture2D(u_image, clamp(v_uv - o2, 0.0, 1.0))) * u_k1.y;\n  sum += (texture2D(u_image, clamp(v_uv + o3, 0.0, 1.0)) + texture2D(u_image, clamp(v_uv - o3, 0.0, 1.0))) * u_k1.w;\n  sum += (texture2D(u_image, clamp(v_uv + o4, 0.0, 1.0)) + texture2D(u_image, clamp(v_uv - o4, 0.0, 1.0))) * u_k2.y;\n  sum += (texture2D(u_image, clamp(v_uv + o5, 0.0, 1.0)) + texture2D(u_image, clamp(v_uv - o5, 0.0, 1.0))) * u_k2.w;\n  sum += (texture2D(u_image, clamp(v_uv + o6, 0.0, 1.0)) + texture2D(u_image, clamp(v_uv - o6, 0.0, 1.0))) * u_k3.y;\n  sum += (texture2D(u_image, clamp(v_uv + o7, 0.0, 1.0)) + texture2D(u_image, clamp(v_uv - o7, 0.0, 1.0))) * u_k3.w;\n  gl_FragColor = sum;\n}\n";
export declare const FS_SOURCE: string;
export declare const FS_SOURCE_UNFUSED: string;
export declare const FS_SOURCE_FUSED: string;
