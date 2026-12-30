# `@shulya/liquid-glass`

[![npm version](https://img.shields.io/npm/v/@shulya/liquid-glass?style=flat-square&color=007aff)](https://www.npmjs.com/package/@shulya/liquid-glass)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-liquid.shulya.tech-ff2d55?style=flat-square)](https://liquid.shulya.tech)
[![GitHub Repo](https://img.shields.io/badge/GitHub-shulya--tech%2Fliquid--glass-181717?style=flat-square&logo=github)](https://github.com/shulya-tech/liquid-glass)
[![GPU Accelerated](https://img.shields.io/badge/Engine-Screen--Space%20WebGL%20%2B%20Canvas%20Fallback-30d158?style=flat-square)](#why-shulyaliquid-glass)
[![Frameworks](https://img.shields.io/badge/Frameworks-React%20%7C%20Vue%20%7C%20Svelte%20%7C%20Angular%20%7C%20Solid-af52de?style=flat-square)](#framework-integrations)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-black?style=flat-square)](https://github.com/shulya-tech/liquid-glass/blob/main/LICENSE)

**`@shulya/liquid-glass`** is an ultra-fast, hardware-accelerated optical liquid glass engine for modern web applications. Turn any HTML container, card, navigation bar, modal, or interactive element into realistic, refractive **Liquid Glass** with real-time controls over **`rim`**, **`ior`**, **`height`**, **`frosted`**, and organic **`fusionDistance`** (liquid surface merging across shared `zIndex` layers).

> **Note: I managed to achieve zero-lag scrolling by taking full control over handling all scroll types, and I will likely publish this solution in future updates. In the meantime, I have added the ability for you to implement your own solution and documented it in [Zero-Lag Scroll Synchronization](#zero-lag-scroll-synchronization-optional). You can see the live result at [https://shulya.tech](https://shulya.tech).**

- **Live Interactive Demo:** [https://liquid.shulya.tech](https://liquid.shulya.tech)
- **NPM Package:** [https://www.npmjs.com/package/@shulya/liquid-glass](https://www.npmjs.com/package/@shulya/liquid-glass)
- **GitHub Repository:** [https://github.com/shulya-tech/liquid-glass](https://github.com/shulya-tech/liquid-glass)

<p align="center">
  <img src="./desktop.png" alt="Liquid Glass Desktop Playground" width="100%" />
  <br />
  <sub><b>Desktop Playground:</b> High-contrast optical test stage, live refraction, and interactive control shelf.</sub>
</p>

<p align="center">
  <img src="./mobile.jpg" alt="Liquid Glass Mobile Experience" width="360" />
  <br />
  <sub><b>Mobile Fluidity:</b> Responsive touch interaction, smooth gestures, and 60–120 FPS liquid coalescence.</sub>
</p>

---

## Why `@shulya/liquid-glass`? (Comparison with Other Approaches)

Most attempts to bring Apple-style "liquid glass" to the web fall into four traps: heavy 3D game engines, sluggish SVG filters, static PNG/video illusions, or complex unoptimized raymarching shaders.

Here is how `@shulya/liquid-glass` compares:

| Feature / Metric             |        Three.js / Spline (3D)         |       SVG `<feDisplacementMap>`        |    CSS `backdrop-filter`     |                  `@shulya/liquid-glass`                   |
| :--------------------------- | :-----------------------------------: | :------------------------------------: | :--------------------------: | :-------------------------------------------------------: |
| **Runtime Bundle Size**      |         **600 KB – 2 MB+** ❌         |                 ~0 KB                  |             0 KB             |            **< 15 KB** (Zero Dependencies) ⚡             |
| **Mobile Performance**       |        15–30 FPS (Low FPS) ❌         |      5–15 FPS (CPU Bottleneck) ❌      |      60 FPS (Blur only)      |         **60–120 FPS** (Native Hardware Speed) 🚀         |
| **Physical Refraction**      |       Yes (Expensive 3D meshes)       |      Fake 2D mapping (jagged) ❌       | None (Only Gaussian blur) ❌ |     **True Snell's Law Refraction** (Optical LUT) ✅      |
| **Chromatic Dispersion**     |      Heavy Multi-Pass Shader ❌       |                None ❌                 |           None ❌            |         **RGB Wavelength Splitting** ($O(1)$) ✅          |
| **Liquid Fusion / Merging**  | Complex Metaballs / Marching Cubes ❌ | `<feColorMatrix>` blur hack (messy) ❌ |       Not Possible ❌        |        **Analytic Continuous $C^1$ SDF Fusion** ✅        |
| **Idle Resource Usage**      |      High continuous GPU draw ❌      |  High CPU load during interaction ❌   |             Zero             |            **0% Idle Load (On-Demand RAF)** ⚡            |
| **Fallback & Compatibility** |        Fails without WebGL ❌         |     Inconsistent cross-browser ❌      |          Universal           | **Auto WebGL + 2D Canvas Fallback** (Works Everywhere) 🛡️ |

### Key Architectural Advantages:

1. **Screen-Space 2D Shader (Zero 3D Overhead)**  
   Unlike Three.js or Babylon.js, which create 3D camera matrices, scene graphs, and geometry meshes, `@shulya/liquid-glass` runs as a pure **2D Screen-Space shader**. It evaluates 2D Signed Distance Fields (SDFs) directly on the pixels of your elements. No 3D meshes, no matrix inversions, no overhead.

2. **Empirical Optical Calibration Matrix (Hardware LUT)**  
   Optical refraction, chromatic dispersion (wavelength-dependent index of refraction), specular rim sheen, edge glints, and drop-shadow attenuation are pre-computed into a `256×2` calibration texture (`tables/optical_calibration_matrix.xlsx`). On the GPU, these are sampled in a **single clock cycle** with zero expensive `exp()`/`log()` loops in the fragment shader.

3. **Singularity-Free Liquid Coalescence (`fusionDistance` + `zIndex`)**  
   When two or more glass elements sharing the same `zIndex` come within `fusionDistance`, surface tension pulls them into a single, seamless liquid meniscus. Our analytical $C^1$-continuous bridging formula prevents neck erosion, while gradient-proportional deflection eliminates ray crossing, singularities, and visual tears.

4. **Guaranteed Universal Compatibility (Seamless Fallback)**  
   If WebGL is unavailable, blocked by security policies, or loses its context, the engine automatically and silently falls back to its optimized 2D Canvas pipeline with pre-computed `Float32Array` TypedArray LUTs. Your UI never goes black.

5. **0% Load When Idle (Energy Efficient)**  
   The rendering loop is strictly demand-driven via `requestAnimationFrame`. When elements are stationary, **CPU and GPU usage is exactly 0%**—no background animation timers or unnecessary repaint cycles.

6. **Butteraugli-Calibrated Adaptive DPR & Viewport Culling**  
   By default (`dpr: 0`), the engine automatically selects a perceptually calibrated DPR based on `frosted` level and browser/device (`2.0` → `1.5` → `1.25` → `1.0` on desktop; `1.35` → `1.2` → `1.05` → `1.0` on mobile and Apple Safari) with smooth `smoothstep` SDF edge anti-aliasing. Off-screen elements are automatically culled via `IntersectionObserver`, and scrollable containers use lightweight parent-mounted 2D proxy canvases fed by a single offscreen WebGL context.

7. **Buffered DOM Surface Cache (`domCachePad`) & Hollow Clear-Glass Culling**  
   The stage compositor caches DOM surfaces into a shared offscreen buffer sized to the maximum `domCachePad` among active blocks on screen (default `200 px`), while filtering `paintDomSurfaces` to each block's vertically padded `clusterBox` (`[top - domCachePad, bottom + domCachePad]`). Scrolling within the buffer shifts the cached DOM layer with a single `drawImage` instead of re-traversing the DOM on every frame, and hover-triggered CSS transitions during scroll do not invalidate the cache. For clear-glass elements (`frosted === 0` with no WebGL tint), the interior is excluded from both DOM surface capture and fragment shader shading (using a 4-quad hollow frame and inner-rim alpha feathering so the `discard` boundary blends seamlessly into the live DOM), and `frosted === 0` clusters are excluded from blur-pass scissor bounds.

8. **High-Performance GPU Upload Path**  
   WebGL contexts request `powerPreference: 'high-performance'` and upload the stage canvas via direct `texSubImage2D(..., sourceCanvas)` to preserve fast GPU-to-GPU `CopyTexture` paths without CPU readbacks.

---

## Installation

```bash
npm install @shulya/liquid-glass
# or
pnpm add @shulya/liquid-glass
# or
yarn add @shulya/liquid-glass
```

---

## Interactive React Playground (`example/`)

> **Try it online right now:** [**https://liquid.shulya.tech**](https://liquid.shulya.tech)  
> **Source code on GitHub:** [**github.com/shulya-tech/liquid-glass/tree/main/example**](https://github.com/shulya-tech/liquid-glass/tree/main/example)

The repository includes a complete **React + Vite** interactive playground in [`example/`](./example/) ([`example/src/App.jsx`](./example/src/App.jsx)) where you can drag three `<LiquidGlass>` components over typography, stripes, and dynamic color gradients.

### Running the React Playground Locally

```bash
# 1. Build the library bundles from the root directory
npm run build

# 2. Install example dependencies and start the Vite dev server
cd example
npm install
npm run dev
```

Open **`http://localhost:5173`** to test:

- Dragging glass bodies across gradients, text, and patterns with zero-overhead `scheduleStageRedraw(false)` tracking.
- Bringing shapes together to observe organic liquid fusion (`fusionDistance` on shared `zIndex`).
- Adaptive Butteraugli-calibrated Retina DPR scaling across desktop, Safari, and high-DPR mobile devices.
- Adjusting **`Bevel Rim`**, **`Refraction (IOR)`**, **`Thickness (Height)`**, and **`Frosted Glass`**.

---

## Optical Parameters & Strict Bounds

Every component, hook, directive, and controller accepts the following configuration:

| Parameter            |       Type       |  Default   |  Min   |  Max   | Description                                                                                                                                                                                                                                                                                                 |
| :------------------- | :--------------: | :--------: | :----: | :----: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`rim`**            |     `number`     |  **`16`**  |  `4`   |  `48`  | Width of the curved perimeter bevel and specular highlight (in `px`).                                                                                                                                                                                                                                       |
| **`ior`**            |     `number`     | **`1.46`** | `1.05` | `2.20` | Optical Index of Refraction controlling background bending intensity.                                                                                                                                                                                                                                       |
| **`height`**         |     `number`     |  **`18`**  |  `2`   |  `50`  | Apparent elevation and optical thickness of the glass slab (in `px`).                                                                                                                                                                                                                                       |
| **`frosted`**        |     `number`     |  **`0`**   |  `0`   |  `32`  | Hardware two-pass separable surface blur radius in `px` (`0` = crystal clear, `>0` = frosted satin glass). Always prefer over CSS `backdrop-filter`.                                                                                                                                                        |
| **`fusionDistance`** |     `number`     |  **`88`**  |  `10`  | `200`  | Distance threshold (in `px`) for liquid bridge formation between adjacent elements sharing the same `z-index`.                                                                                                                                                                                              |
| **`zIndex`**         |     `number`     |   `auto`   |   —    |   —    | Layer index controlling stacking order and liquid merging. Elements with the **exact same `z-index` automatically fuse** like physical liquid drops; elements with different `z-index` slide independently as separate optical layers (higher layers refract lower layers and their DOM content).           |
| **`dpr`**            |     `number`     |  **`0`**   | `0.5`  | `3.0`  | Custom device pixel ratio override (`0` = Butteraugli-calibrated automatic DPR based on `frosted` and device/Safari).                                                                                                                                                                                       |
| **`domCachePad`**    |     `number`     | **`200`**  |  `0`   | `1200` | Vertical DOM cache buffer padding in `px` (e.g. `200`, `400`, `800`). Expands this element's DOM capture band `[top - domCachePad, bottom + domCachePad]` and sets the shared `domCacheCanvas` buffer height to `Math.max(...)` across active blocks on screen. Also supported via `data-lg-dom-cache-pad`. |
| **`enabled`**        |    `boolean`     | **`true`** |   —    |   —    | Dynamically enable or pause the Liquid Glass optical effect.                                                                                                                                                                                                                                                |
| **`borderRadius`**   | `number \| null` |   `null`   |  `0`   | `999`  | Optional corner radius override in `px` (inherits CSS `border-radius` by default).                                                                                                                                                                                                                          |

Constants `OPTICAL_DEFAULTS` and `OPTICAL_LIMITS` are exported from every package entry point.

---

## Framework Integrations

### 1. React (`@shulya/liquid-glass/react`)

```tsx
import {
  LiquidGlass,
  useLiquidGlass,
  isWebGLActive,
  setUseWebGL,
} from "@shulya/liquid-glass/react";

export function GlassCard() {
  return (
    <LiquidGlass
      rim={16}
      ior={1.46}
      height={18}
      frosted={0}
      fusionDistance={88}
      zIndex={20}
      className="p-6 rounded-3xl"
    >
      <h2>Liquid Glass Card</h2>
      <p>Hardware-accelerated refractive optical container.</p>
    </LiquidGlass>
  );
}

// Or via Hook for existing elements:
export function StaticNavbar() {
  const glassRef = useLiquidGlass<HTMLElement>({
    rim: 16,
    ior: 1.46,
    height: 18,
    frosted: 8,
    zIndex: 50, // distinct z-index isolates the navbar from other glass layers
  });

  return (
    <nav ref={glassRef} className="top-nav">
      Navigation Bar
    </nav>
  );
}
```

---

### 2. Vue 3 (`@shulya/liquid-glass/vue`)

```vue
<script setup>
import { ref } from "vue";
import { LiquidGlass, vLiquidGlass } from "@shulya/liquid-glass/vue";

const ior = ref(1.46);
const frosted = ref(0);
</script>

<template>
  <!-- Component with liquid fusion -->
  <LiquidGlass
    :rim="16"
    :ior="ior"
    :height="18"
    :frosted="frosted"
    :fusion-distance="88"
    :z-index="20"
    class="glass-box"
  >
    <h3>Vue Liquid Glass</h3>
  </LiquidGlass>

  <!-- Or via directive on any element -->
  <section
    v-liquid-glass="{
      rim: 16,
      ior: 1.46,
      height: 18,
      frosted: 0,
      zIndex: 50,
    }"
  >
    Isolated Glass Panel
  </section>
</template>
```

---

### 3. Svelte (`@shulya/liquid-glass/svelte`)

```svelte
<script>
  import { liquidGlass } from '@shulya/liquid-glass/svelte';

  let rim = 16;
  let ior = 1.46;
  let height = 18;
  let frosted = 0;
  let fusionDistance = 88;
</script>

<div
  class="glass-panel"
  use:liquidGlass={{ rim, ior, height, frosted, fusionDistance }}
>
  <h3>Svelte Liquid Glass</h3>
</div>
```

---

### 4. Angular (`@shulya/liquid-glass/angular`)

```ts
import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
} from "@angular/core";
import {
  attachAngularLiquidGlass,
  LiquidGlassController,
} from "@shulya/liquid-glass/angular";

@Component({
  selector: "app-glass-card",
  standalone: true,
  template: `
    <div #glassBox class="glass-card">
      <h3>Angular Liquid Glass</h3>
    </div>
  `,
})
export class GlassCardComponent implements AfterViewInit, OnDestroy {
  @ViewChild("glassBox", { static: true }) glassBox!: ElementRef<HTMLElement>;
  private controller?: LiquidGlassController;

  ngAfterViewInit() {
    this.controller = attachAngularLiquidGlass(this.glassBox, {
      rim: 16,
      ior: 1.46,
      height: 18,
      frosted: 0,
      fusionDistance: 88,
      zIndex: 20,
    });
  }

  ngOnDestroy() {
    this.controller?.destroy();
  }
}
```

---

### 5. SolidJS (`@shulya/liquid-glass/solid`)

```tsx
import { createSignal } from "solid-js";
import { liquidGlass } from "@shulya/liquid-glass/solid";

export function SolidGlassDemo() {
  const [rim, setRim] = createSignal(16);
  const [ior, setIor] = createSignal(1.46);

  // Prevents TypeScript / IDEs from marking the directive import as unused
  false && liquidGlass;

  return (
    <div
      class="glass-card"
      use:liquidGlass={() => ({
        rim: rim(),
        ior: ior(),
        height: 18,
        frosted: 0,
        fusionDistance: 88,
      })}
    >
      <h3>SolidJS Liquid Glass</h3>
    </div>
  );
}
```

---

### 6. Vanilla JS / TypeScript (`@shulya/liquid-glass`)

```js
import {
  createLiquidGlass,
  setUseWebGL,
  isWebGLActive,
  OPTICAL_DEFAULTS,
} from "@shulya/liquid-glass";

const glass = createLiquidGlass("#my-card", {
  rim: 16,
  ior: 1.46,
  height: 18,
  frosted: 0,
  fusionDistance: 88,
  zIndex: 20,
});

// Dynamically update parameters:
glass.update({
  rim: 24,
  ior: 1.58,
  height: 22,
});

// Check or toggle GPU/CPU backends programmatically:
console.log("Using WebGL:", isWebGLActive()); // true
setUseWebGL(false); // switches to 2D Canvas fallback
```

---

## Custom WebGL Background Canvases

If you render a custom animated WebGL `<canvas>` behind Liquid Glass elements, initialize its context with `preserveDrawingBuffer: true` so the stage compositor can sample the live background without reading a cleared black buffer:

```js
const gl = canvas.getContext("webgl", {
  alpha: false,
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: "high-performance",
});
```

---

## Zero-Lag Scroll Synchronization (Optional)

In modern browsers, native scrolling (`wheel` / touch / scrollbar) runs on a separate compositor thread ahead of JavaScript `scroll` and `requestAnimationFrame` events, which can cause a 1–2 frame lag behind `fixed`/`sticky` glass layers.

If your site uses a JS-driven smooth scroller (such as **Lenis** or a custom `wheel` `requestAnimationFrame` loop), call `redrawStageNow(true)` in the same `requestAnimationFrame` tick right after updating the scroll position so the DOM scroll and the WebGL glass render in the exact same frame:

```js
import { redrawStageNow } from "@shulya/liquid-glass";

function raf(time) {
  lenis.raf(time);
  redrawStageNow(true);
  requestAnimationFrame(raf);
}
requestAnimationFrame(raf);
```

---

## Pre-Computed Calibration Dataset

The library includes pre-computed empirical lookup tables located in:

- `tables/optical_calibration_matrix.xlsx` (Excel workbook for inspection and optical curve design)
- `tables/optical_calibration_matrix.csv` (CSV mirror)
- `dist/tables.mjs` (`Float32Array` runtime lookup arrays `_T0` – `_T4`, `_B0` – `_B2`, `_S0`)

---

## License

Apache-2.0 © [Shulya LLC](https://github.com/shulya-tech)
