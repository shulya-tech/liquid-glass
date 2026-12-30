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
  DOWNSAMPLE_FS: () => DOWNSAMPLE_FS,
  FS_SOURCE: () => FS_SOURCE,
  FS_SOURCE_FUSED: () => FS_SOURCE_FUSED,
  FS_SOURCE_UNFUSED: () => FS_SOURCE_UNFUSED,
  MAX_CLUSTER_ELEMENTS: () => MAX_CLUSTER_ELEMENTS,
  SEPARABLE_BLUR_FS: () => SEPARABLE_BLUR_FS,
  VS_SOURCE: () => VS_SOURCE
});
module.exports = __toCommonJS(stdin_exports);
const MAX_CLUSTER_ELEMENTS = 24;
const VS_SOURCE = `attribute vec2 a_pos; varying vec2 v_uv; void main(){ v_uv=a_pos*0.5+0.5; gl_Position=vec4(a_pos,0.0,1.0); }`;
const DOWNSAMPLE_FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv; uniform sampler2D u_image; uniform vec2 u_halfPixel; void main(){ mediump vec4 sum=texture2D(u_image,v_uv-u_halfPixel); sum+=texture2D(u_image,v_uv+vec2(u_halfPixel.x,-u_halfPixel.y)); sum+=texture2D(u_image,v_uv+vec2(-u_halfPixel.x,u_halfPixel.y)); sum+=texture2D(u_image,v_uv+u_halfPixel); gl_FragColor=sum*0.25; }`;
const SEPARABLE_BLUR_FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv; uniform sampler2D u_image; uniform vec2 u_dir; uniform vec4 u_k0; uniform vec4 u_k1; uniform vec4 u_k2; uniform vec4 u_k3; void main(){ mediump vec4 sum=texture2D(u_image,v_uv)*u_k0.y; vec2 o1=u_dir*u_k0.z; vec2 o2=u_dir*u_k1.x; vec2 o3=u_dir*u_k1.z; vec2 o4=u_dir*u_k2.x; vec2 o5=u_dir*u_k2.z; vec2 o6=u_dir*u_k3.x; vec2 o7=u_dir*u_k3.z; sum+=(texture2D(u_image,clamp(v_uv+o1,0.0,1.0))+texture2D(u_image,clamp(v_uv-o1,0.0,1.0)))*u_k0.w; sum+=(texture2D(u_image,clamp(v_uv+o2,0.0,1.0))+texture2D(u_image,clamp(v_uv-o2,0.0,1.0)))*u_k1.y; sum+=(texture2D(u_image,clamp(v_uv+o3,0.0,1.0))+texture2D(u_image,clamp(v_uv-o3,0.0,1.0)))*u_k1.w; sum+=(texture2D(u_image,clamp(v_uv+o4,0.0,1.0))+texture2D(u_image,clamp(v_uv-o4,0.0,1.0)))*u_k2.y; sum+=(texture2D(u_image,clamp(v_uv+o5,0.0,1.0))+texture2D(u_image,clamp(v_uv-o5,0.0,1.0)))*u_k2.w; sum+=(texture2D(u_image,clamp(v_uv+o6,0.0,1.0))+texture2D(u_image,clamp(v_uv-o6,0.0,1.0)))*u_k3.y; sum+=(texture2D(u_image,clamp(v_uv+o7,0.0,1.0))+texture2D(u_image,clamp(v_uv-o7,0.0,1.0)))*u_k3.w; gl_FragColor=sum; }`;
function buildMainFragmentShader({ fused = true } = {}) {
  const header = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

#define MAX_ELEMENTS ${MAX_CLUSTER_ELEMENTS}

varying vec2 v_uv;`;
  const uniforms = `
uniform vec2 u_resolution;
uniform vec2 u_areaOrigin;
uniform vec2 u_stageResolution;
uniform sampler2D u_source;
uniform sampler2D u_lut;
uniform sampler2D u_blur;
uniform float u_frosted;

uniform float u_rim;
uniform float u_ior;
uniform float u_height;
uniform float u_fusionSpan;
uniform float u_count;
uniform float u_dpr;
uniform float u_hasFusedElements;

uniform vec4 u_rects[MAX_ELEMENTS];
uniform vec4 u_params[MAX_ELEMENTS]; // x: rad, y: isCircle, z: fused
uniform vec4 u_tints[MAX_ELEMENTS];`;
  const evalSceneBody = fused ? `  if (u_hasFusedElements < 0.5 || count == 1 || u_fusionSpan <= 0.001) {
    for (int i = 1; i < MAX_ELEMENTS; i++) {
      if (i >= count) break;
      vec3 cur = evalElementGrad(p, u_rects[i], u_params[i].x);
      if (cur.x < d) {
        d = cur.x;
        grad = cur.yz;
        tint = u_tints[i];
      }
    }
  } else {
    float k = max(u_fusionSpan * 0.72, 0.001);
    for (int i = 1; i < MAX_ELEMENTS; i++) {
      if (i >= count) break;
      vec3 cur = evalElementGrad(p, u_rects[i], u_params[i].x);
      float blend = clamp(0.5 + 0.5 * (cur.x - d) / k, 0.0, 1.0);
      d = mix(cur.x, d, blend) - k * blend * (1.0 - blend);
      grad = mix(cur.yz, grad, blend);
      tint = mix(u_tints[i], tint, blend);
    }
  }` : `  for (int i = 1; i < MAX_ELEMENTS; i++) {
    if (i >= count) break;
    vec3 cur = evalElementGrad(p, u_rects[i], u_params[i].x);
    if (cur.x < d) {
      d = cur.x;
      grad = cur.yz;
      tint = u_tints[i];
    }
  }`;
  const emptyOut = "discard;";
  const shadowOut = "gl_FragColor = shadow; return;";
  const finalStage = `vec2 baseP=p+offset; vec2 uvG=baseP/u_stageResolution; vec2 uvR=(p+offset*(1.0+disp))/u_stageResolution; vec2 uvB=(p+offset*(1.0-disp))/u_stageResolution; mediump vec4 gSample=texture2D(u_source,clamp(uvG,0.0,1.0)); mediump vec3 sharpCol; if(disp>0.0001){ sharpCol=vec3( texture2D(u_source,clamp(uvR,0.0,1.0)).r, gSample.g, texture2D(u_source,clamp(uvB,0.0,1.0)).b ); }else{ sharpCol=gSample.rgb; } mediump vec3 bgCol; if(u_frosted>0.001){ mediump vec3 blurCol; if(disp>0.0001){ blurCol=vec3( texture2D(u_blur,clamp(uvR,0.0,1.0)).r, texture2D(u_blur,clamp(uvG,0.0,1.0)).g, texture2D(u_blur,clamp(uvB,0.0,1.0)).b ); }else{ blurCol=texture2D(u_blur,clamp(uvG,0.0,1.0)).rgb; } bgCol=mix(sharpCol,blurCol,clamp(u_frosted,0.0,1.0)); }else{ bgCol=sharpCol; } mediump float outAlpha=edgeAlpha*max(gSample.a,clamp(activeTintA+dot(highlightCol,vec3(0.333)),0.0,1.0))*innerFeather; mediump float clearMode=1.0-step(0.001,u_frosted); mediump vec3 opticalTrans=bgCol*mix(vec3(1.0),mTint.rgb,activeTintA*0.85)+mTint.rgb*(activeTintA*0.15); mediump vec3 frostedMix=bgCol*invTA+mTint.rgb*activeTintA; mediump vec3 finalRgb=mix(frostedMix,opticalTrans,clearMode)+highlightCol; mediump vec3 clampedRgb=clamp(finalRgb,0.0,1.0); gl_FragColor=vec4(clampedRgb*outAlpha,outAlpha);`;
  return `${header}
${uniforms}

float evalElementDist(vec2 p, vec4 rect, float rad) {
  vec2 rel = p - rect.xy;
  vec2 halfSize = rect.zw;
  float r = min(rad, min(halfSize.x, halfSize.y));
  vec2 q = abs(rel) - halfSize + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec3 evalElementGrad(vec2 p, vec4 rect, float rad) {
  vec2 rel = p - rect.xy;
  vec2 halfSize = rect.zw;
  float r = min(rad, min(halfSize.x, halfSize.y));
  vec2 dxy = abs(rel) - (halfSize - r);
  vec2 s = step(0.0, rel) * 2.0 - 1.0;
  vec2 q = max(dxy, 0.0);
  float qLen = length(q);
  float dist = min(max(dxy.x, dxy.y), 0.0) + qLen - r;
  vec2 g;
  if (qLen > 0.0001) {
    g = s * (q / qLen);
  } else {
    g = dxy.x > dxy.y ? vec2(s.x, 0.0) : vec2(0.0, s.y);
  }
  return vec3(dist, g);
}

mediump float shadowLookup(float d, float blur) {
  float sigma = max(0.5, blur * 0.5);
  float u = clamp((d / sigma + 5.0) * 0.1, 0.0, 1.0);
  return texture2D(u_lut, vec2((u * 255.0 + 0.5) / 256.0, 0.75)).r;
}

mediump vec4 calcDropShadow(float d, vec2 grad) {
  float d1 = d - grad.y * (14.0 * u_dpr);
  float d2 = d - grad.y * (2.0 * u_dpr);
  mediump float a1 = shadowLookup(d1, 28.0 * u_dpr) * 0.16;
  mediump float a2 = shadowLookup(d2, 6.0 * u_dpr) * 0.06;
  mediump float totalA = a1 + a2 - a1 * a2;
  return vec4(0.0, 0.0, 0.0, totalA);
}

void main() {
  vec2 p_local = vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y);
  vec2 p = u_areaOrigin + p_local;

  int count = int(u_count + 0.5);
  if (count <= 0) {
    ${emptyOut}
  }

  vec3 first = evalElementGrad(p, u_rects[0], u_params[0].x);
  float d = first.x;
  vec2 grad = first.yz;
  vec4 tint = u_tints[0];

${evalSceneBody}

  if (d > 0.85) {
    if (d < 50.0 * u_dpr) {
      mediump vec4 shadow = calcDropShadow(d, grad);
      if (shadow.a > 0.001) {
        ${shadowOut}
      }
    }
    ${emptyOut}
  }

  mediump float edgeAlpha = smoothstep(0.85, -0.85, d);
  if (edgeAlpha <= 0.0) {
    ${emptyOut}
  }

  mediump vec4 mTint = tint;
  mediump float activeTintA = mTint.a;
  mediump float invTA = 1.0 - activeTintA;

  if (d <= -u_rim && u_frosted <= 0.001 && activeTintA <= 0.001) {
    discard;
  }

  mediump float innerFeather = 1.0;
  if (u_frosted <= 0.001 && activeTintA <= 0.001) {
    mediump float featherW = clamp(u_rim * 0.25, 3.0, 8.0);
    innerFeather = smoothstep(-u_rim, -u_rim + featherW, d);
  }

  vec2 offset = vec2(0.0);
  mediump float topSheenVal = 0.0;
  float disp = 0.0;

  float gradLen = length(grad);
  float slopeFactor = clamp(gradLen, 0.0, 1.0);
  vec2 norm = gradLen > 0.0001 ? grad / gradLen : vec2(0.0);

  if (d < 0.0 && -d < u_rim) {
    float u = -d / max(u_rim, 1.0);
    mediump vec4 lut = texture2D(u_lut, vec2((u * 255.0 + 0.5) / 256.0, 0.25));
    float gain = float(lut.r) * 3.0;
    mediump float sheen = lut.b * 32.0;
    disp = float(lut.a) * 0.025 * innerFeather;

    float maxShift = u_rim * 1.25;
    float rawShift = gain * (u_ior - 1.0) * u_height;
    float shift = clamp(rawShift, -maxShift, maxShift) * innerFeather;
    offset = -norm * slopeFactor * shift;

    if (norm.y < -0.2) {
      topSheenVal = sheen * (-norm.y * slopeFactor) * innerFeather;
    }
  }

  mediump float glintVal = 0.0;
  float absD = abs(d);
  if (absD < 3.0) {
    float gPos = absD * 0.33;
    mediump vec4 gLut = texture2D(u_lut, vec2((gPos * 255.0 + 0.5) / 256.0, 0.25));
    glintVal = gLut.g * 255.0 * slopeFactor;
  }

  mediump float isTinted = step(0.15, mTint.a);
  mediump float clearH = (topSheenVal * 0.92 + glintVal * 0.88) / 255.0;
  mediump float tintedH = (topSheenVal * 0.78 + glintVal * 0.65) / 255.0;
  mediump vec3 highlightCol = mix(
    vec3(clearH),
    vec3(tintedH * 0.72, tintedH * 0.88, tintedH),
    isTinted
  );

${finalStage}
}
`;
}
const FS_SOURCE = buildMainFragmentShader({ fused: true });
const FS_SOURCE_UNFUSED = buildMainFragmentShader({ fused: false });
const FS_SOURCE_FUSED = FS_SOURCE;
