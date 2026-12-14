/**
 * WebGL GLSL ES 1.00 Shaders
 * Mobile-compliant, Dual-Kawase Down/Up filters,
 * Analytical SDF + Dual-Number Gradient + Maslov LogSumExp Smooth Union,
 * and LUT-protected optical refraction compositor.
 */

export const MAX_CLUSTER_ELEMENTS = 24;

export const VS_SOURCE = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const DOWNSAMPLE_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 v_uv;
uniform sampler2D u_image;
uniform vec2 u_halfPixel;

void main() {
  vec4 sum = texture2D(u_image, v_uv - u_halfPixel);
  sum += texture2D(u_image, v_uv + vec2(u_halfPixel.x, -u_halfPixel.y));
  sum += texture2D(u_image, v_uv + vec2(-u_halfPixel.x, u_halfPixel.y));
  sum += texture2D(u_image, v_uv + u_halfPixel);
  gl_FragColor = sum * 0.25;
}
`;

export const UPSAMPLE_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 v_uv;
uniform sampler2D u_image;
uniform vec2 u_halfPixel;

void main() {
  vec2 d = u_halfPixel;
  vec4 sum = texture2D(u_image, v_uv) * 0.25;
  sum += (texture2D(u_image, v_uv - vec2(d.x, 0.0)) +
          texture2D(u_image, v_uv + vec2(d.x, 0.0)) +
          texture2D(u_image, v_uv - vec2(0.0, d.y)) +
          texture2D(u_image, v_uv + vec2(0.0, d.y))) * 0.125;
  sum += (texture2D(u_image, v_uv + vec2(-d.x, -d.y)) +
          texture2D(u_image, v_uv + vec2( d.x, -d.y)) +
          texture2D(u_image, v_uv + vec2(-d.x,  d.y)) +
          texture2D(u_image, v_uv + vec2( d.x,  d.y))) * 0.0625;
  gl_FragColor = sum;
}
`;

export const FS_SOURCE = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

#define MAX_ELEMENTS ${MAX_CLUSTER_ELEMENTS}

varying vec2 v_uv;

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
uniform vec4 u_tints[MAX_ELEMENTS];

float evalElementDist(vec2 p, vec4 rect, float rad, float isCircle) {
  vec2 rel = p - rect.xy;
  vec2 halfSize = rect.zw;
  if (isCircle > 0.5) {
    return length(rel) - min(halfSize.x, halfSize.y);
  }
  float r = min(rad, min(halfSize.x, halfSize.y));
  vec2 q = abs(rel) - halfSize + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

// Analytical SDF + exact dual-number gradient (d, gx, gy) in a single pass
vec3 evalElementGrad(vec2 p, vec4 rect, float rad, float isCircle) {
  vec2 rel = p - rect.xy;
  vec2 halfSize = rect.zw;
  if (isCircle > 0.5) {
    float r = min(halfSize.x, halfSize.y);
    float len = length(rel);
    vec2 g = len > 0.0001 ? rel / len : vec2(0.0, 1.0);
    return vec3(len - r, g);
  }
  float r = min(rad, min(halfSize.x, halfSize.y));
  vec2 dxy = abs(rel) - (halfSize - r);
  vec2 s = vec2(rel.x < 0.0 ? -1.0 : 1.0, rel.y < 0.0 ? -1.0 : 1.0);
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

// Scalar streaming LogSumExp scene distance (zero local arrays, used for drop shadow)
float mapSceneDist(vec2 p) {
  int count = int(u_count + 0.5);
  if (count <= 0) return 9999.0;
  float dMin = evalElementDist(p, u_rects[0], u_params[0].x, u_params[0].y);
  if (u_hasFusedElements < 0.5 || count == 1 || u_fusionSpan <= 0.001) {
    for (int i = 1; i < MAX_ELEMENTS; i++) {
      if (i >= count) break;
      dMin = min(dMin, evalElementDist(p, u_rects[i], u_params[i].x, u_params[i].y));
    }
    return dMin;
  }

  float h = max(u_fusionSpan * 0.36, 0.001);
  float sumW = 1.0;
  for (int i = 1; i < MAX_ELEMENTS; i++) {
    if (i >= count) break;
    float d = evalElementDist(p, u_rects[i], u_params[i].x, u_params[i].y);
    if (d < dMin) {
      sumW = sumW * exp(-clamp((dMin - d) / h, 0.0, 24.0)) + 1.0;
      dMin = d;
    } else {
      sumW += exp(-clamp((d - dMin) / h, 0.0, 24.0));
    }
  }
  return dMin - h * log(max(sumW, 1e-6));
}

float shadowGaussCDF(float d, float blur) {
  float sigma = max(0.5, blur * 0.5);
  float x = d / sigma;
  if (x > 5.0) return 0.0;
  if (x < -5.0) return 1.0;
  return 1.0 / (1.0 + exp(1.702 * x));
}

vec4 calcDropShadow(vec2 p) {
  vec2 off1 = vec2(0.0, 14.0 * u_dpr);
  float blur1 = 28.0 * u_dpr;
  float a1 = shadowGaussCDF(mapSceneDist(p - off1), blur1) * 0.16;

  vec2 off2 = vec2(0.0, 2.0 * u_dpr);
  float blur2 = 6.0 * u_dpr;
  float a2 = shadowGaussCDF(mapSceneDist(p - off2), blur2) * 0.06;

  float totalA = a1 + a2 - a1 * a2;
  return vec4(0.0, 0.0, 0.0, totalA);
}

void main() {
  vec2 p_local = vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y);
  vec2 p = u_areaOrigin + p_local;

  int count = int(u_count + 0.5);
  if (count <= 0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec3 first = evalElementGrad(p, u_rects[0], u_params[0].x, u_params[0].y);
  float d = first.x;
  vec2 grad = first.yz;
  vec4 tint = u_tints[0];

  if (u_hasFusedElements < 0.5 || count == 1 || u_fusionSpan <= 0.001) {
    for (int i = 1; i < MAX_ELEMENTS; i++) {
      if (i >= count) break;
      vec3 cur = evalElementGrad(p, u_rects[i], u_params[i].x, u_params[i].y);
      if (cur.x < d) {
        d = cur.x;
        grad = cur.yz;
        tint = u_tints[i];
      }
    }
  } else {
    float h = max(u_fusionSpan * 0.36, 0.001);
    float dMin = first.x;
    float sumW = 1.0;
    vec2 sumGrad = first.yz;
    vec4 sumTint = u_tints[0];
    for (int i = 1; i < MAX_ELEMENTS; i++) {
      if (i >= count) break;
      vec3 cur = evalElementGrad(p, u_rects[i], u_params[i].x, u_params[i].y);
      if (cur.x < dMin) {
        float scale = exp(-clamp((dMin - cur.x) / h, 0.0, 24.0));
        sumW = sumW * scale + 1.0;
        sumGrad = sumGrad * scale + cur.yz;
        sumTint = sumTint * scale + u_tints[i];
        dMin = cur.x;
      } else {
        float w = exp(-clamp((cur.x - dMin) / h, 0.0, 24.0));
        sumW += w;
        sumGrad += w * cur.yz;
        sumTint += w * u_tints[i];
      }
    }
    float invW = 1.0 / max(sumW, 1e-6);
    d = dMin - h * log(max(sumW, 1e-6));
    grad = sumGrad * invW;
    tint = sumTint * invW;
  }

  if (d > 0.5) {
    if (d < 50.0 * u_dpr) {
      vec4 shadow = calcDropShadow(p);
      if (shadow.a > 0.001) {
        gl_FragColor = shadow;
        return;
      }
    }
    gl_FragColor = vec4(0.0);
    return;
  }

  float edgeAlpha = clamp(0.5 - d, 0.0, 1.0);
  if (edgeAlpha <= 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float frostedFactor = clamp(u_frosted / 10.0, 0.0, 1.0);
  float activeTintA = mix(min(tint.a, 0.03), tint.a, frostedFactor);
  float invTA = 1.0 - activeTintA;

  vec2 offset = vec2(0.0);
  float topSheenVal = 0.0;
  float disp = 0.0;

  float gradLen = length(grad);
  float slopeFactor = clamp(gradLen, 0.0, 1.0);
  vec2 norm = gradLen > 0.0001 ? grad / gradLen : vec2(0.0);

  if (d < 0.0 && -d < u_rim) {
    float u = -d / max(u_rim, 1.0);
    vec4 lut = texture2D(u_lut, vec2((u * 255.0 + 0.5) / 256.0, 0.5));
    float gain = lut.r * 3.0;
    float sheen = lut.b * 32.0;
    disp = lut.a * 0.025;

    float maxShift = u_rim * 1.25;
    float rawShift = gain * (u_ior - 1.0) * u_height;
    float shift = clamp(rawShift, -maxShift, maxShift);
    offset = -norm * slopeFactor * shift;

    if (norm.y < -0.2) {
      topSheenVal = sheen * (-norm.y) * slopeFactor;
    }
  }

  float glintVal = 0.0;
  float absD = abs(d);
  if (absD < 3.0) {
    float gPos = absD * 0.33;
    vec4 gLut = texture2D(u_lut, vec2((gPos * 255.0 + 0.5) / 256.0, 0.5));
    glintVal = gLut.g * 255.0 * slopeFactor;
  }

  vec2 baseP = p + offset;
  vec2 uvG = baseP / u_stageResolution;
  vec2 uvR = (p + offset * (1.0 + disp)) / u_stageResolution;
  vec2 uvB = (p + offset * (1.0 - disp)) / u_stageResolution;

  vec3 sharpCol;
  if (disp > 0.0001) {
    sharpCol = vec3(
      texture2D(u_source, clamp(uvR, 0.0, 1.0)).r,
      texture2D(u_source, clamp(uvG, 0.0, 1.0)).g,
      texture2D(u_source, clamp(uvB, 0.0, 1.0)).b
    );
  } else {
    sharpCol = texture2D(u_source, clamp(uvG, 0.0, 1.0)).rgb;
  }

  vec3 bgCol;
  if (u_frosted > 0.001) {
    vec3 blurCol;
    if (disp > 0.0001) {
      blurCol = vec3(
        texture2D(u_blur, clamp(uvR, 0.0, 1.0)).r,
        texture2D(u_blur, clamp(uvG, 0.0, 1.0)).g,
        texture2D(u_blur, clamp(uvB, 0.0, 1.0)).b
      );
    } else {
      blurCol = texture2D(u_blur, clamp(uvG, 0.0, 1.0)).rgb;
    }
    bgCol = mix(sharpCol, blurCol, clamp(u_frosted, 0.0, 1.0));
  } else {
    bgCol = sharpCol;
  }

  vec3 finalRgb;
  if (tint.a < 0.15) {
    float clearH = topSheenVal * 0.92 + glintVal * 0.88;
    finalRgb = bgCol * invTA + tint.rgb * activeTintA + vec3(clearH / 255.0);
  } else {
    float highlight = topSheenVal * 0.78 + glintVal * 0.65;
    finalRgb = bgCol * invTA + tint.rgb * activeTintA + vec3(
      highlight * 0.72 / 255.0,
      highlight * 0.88 / 255.0,
      highlight / 255.0
    );
  }

  vec3 clampedRgb = clamp(finalRgb, 0.0, 1.0);
  gl_FragColor = vec4(clampedRgb * edgeAlpha, edgeAlpha);
}
`;
