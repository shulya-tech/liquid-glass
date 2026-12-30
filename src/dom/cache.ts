/**
 * Universal Region-Only DOM Surface Cache Painter
 */

import type { ClusterBox, LiquidGlassControllerLike } from '../core/types';
import {
  resolveCanvasFont,
  isVisibleColor,
  extractLinearGradientSpec,
  buildLinearGradient,
  applyElementTransform,
  getEffectiveZIndex,
  isElementBelowBgCanvas
} from './styles';
import { getLinesFromTextNode, drawImageElement, drawSvgElement } from './media-painter';

export interface DomPaintCounts {
  belowCount: number;
  aboveCount: number;
}

const SKIP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'TITLE', 'BR', 'HR', 'CANVAS'
]);

const fontMetricsCache = new Map<string, { ascent: number; descent: number } | null>();

function getCachedFontMetrics(ctx: CanvasRenderingContext2D, font: string) {
  if (fontMetricsCache.has(font)) return fontMetricsCache.get(font)!;
  let result: { ascent: number; descent: number } | null = null;
  try {
    const m = ctx.measureText('Hg') as TextMetrics & {
      fontBoundingBoxAscent?: number;
      fontBoundingBoxDescent?: number;
    };
    if (
      typeof m.fontBoundingBoxAscent === 'number' &&
      typeof m.fontBoundingBoxDescent === 'number' &&
      Number.isFinite(m.fontBoundingBoxAscent) &&
      Number.isFinite(m.fontBoundingBoxDescent)
    ) {
      result = {
        ascent: m.fontBoundingBoxAscent,
        descent: m.fontBoundingBoxDescent,
      };
    }
  } catch {
    // Fallback to middle baseline on older browsers
  }
  if (fontMetricsCache.size > 256) fontMetricsCache.clear();
  fontMetricsCache.set(font, result);
  return result;
}

export function paintDomSurfaces(
  aboveCtx: CanvasRenderingContext2D,
  dpr: number,
  vw: number,
  bw: number,
  bh: number,
  minY: number,
  maxY: number,
  originY: number,
  clusterBoxes: ClusterBox[] | null = null,
  controllerRegistry: Set<LiquidGlassControllerLike> | null = null,
  belowCtx: CanvasRenderingContext2D | null = null,
  bgCanvas: HTMLCanvasElement | null = null,
  onlyElements: Element[] | null = null
): DomPaintCounts {
  if (typeof document === 'undefined' || !document.body) return { belowCount: 0, aboveCount: 0 };

  const initCtx = (c: CanvasRenderingContext2D | null) => {
    if (!c) return;
    if (!onlyElements) {
      c.clearRect(0, 0, bw, bh);
    }
    c.save();
    c.scale(dpr, dpr);
    c.translate(0, -originY);
    if (clusterBoxes && clusterBoxes.length > 0) {
      c.beginPath();
      for (let b = 0; b < clusterBoxes.length; b++) {
        const box = clusterBoxes[b];
        c.rect(box.left, box.top, box.right - box.left, box.bottom - box.top);
      }
      c.clip();
    }
  };

  initCtx(aboveCtx);
  initCtx(belowCtx);

  const intersectsAnyCluster = (r: DOMRect): boolean => {
    if (!clusterBoxes || clusterBoxes.length === 0) return true;
    for (let i = 0; i < clusterBoxes.length; i++) {
      const b = clusterBoxes[i];
      if (!(r.left > b.right || r.right < b.left || r.top > b.bottom || r.bottom < b.top)) {
        return true;
      }
    }
    return false;
  };

  const glassElements = new Set<HTMLElement>();
  if (!onlyElements && controllerRegistry) {
    for (const ctrl of controllerRegistry) {
      if (ctrl && ctrl.element) glassElements.add(ctrl.element);
    }
  }
  const isGlassOrDescendant = (node: Element): boolean => {
    if (onlyElements) return false;
    for (const g of glassElements) {
      if (g === node || g.contains(node)) return true;
    }
    return false;
  };

  const bgCanvasZ = bgCanvas ? getEffectiveZIndex(bgCanvas) : -9999;
  const range = typeof document.createRange === 'function' ? document.createRange() : null;
  let allEls: Element[];
  if (onlyElements) {
    allEls = onlyElements;
  } else {
    allEls = [];
    const visit = (node: Element) => {
      const children = node.children;
      if (!children) return;
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        const tag = child.tagName;
        if (SKIP_TAGS.has(tag)) continue;
        if (isGlassOrDescendant(child)) continue;
        if (child.getAttribute('data-lg-ignore') === 'true') continue;

        const r = child.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && (r.bottom < minY - 250 || r.top > maxY + 250)) {
          continue;
        }
        allEls.push(child);
        if (tag !== 'svg' && child.children && child.children.length > 0) {
          visit(child);
        }
      }
    };
    visit(document.body);
  }

  let belowCount = 0;
  let aboveCount = 0;
  const hiddenAncCache = new Map<Element, boolean>();
  const isHiddenByAncestor = (el: Element): boolean => {
    let cur = el.parentElement;
    const chain: Element[] = [];
    let hidden = false;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (hiddenAncCache.has(cur)) {
        hidden = hiddenAncCache.get(cur)!;
        break;
      }
      chain.push(cur);
      const st = window.getComputedStyle(cur);
      if (st.display === 'none' || st.opacity === '0') {
        hidden = true;
        break;
      }
      if (
        (cur.clientHeight === 0 || cur.clientWidth === 0) &&
        (st.overflow === 'hidden' || st.overflow === 'clip' ||
         st.overflowY === 'hidden' || st.overflowY === 'clip' ||
         st.overflowX === 'hidden' || st.overflowX === 'clip')
      ) {
        hidden = true;
        break;
      }
      cur = cur.parentElement;
    }
    for (let k = 0; k < chain.length; k++) {
      hiddenAncCache.set(chain[k], hidden);
    }
    return hidden;
  };

  for (let i = 0; i < allEls.length; i++) {
    const el = allEls[i];
    const tag = el.tagName;
    if (onlyElements) {
      if (SKIP_TAGS.has(tag)) continue;
      if (
        el.getAttribute('data-lg-ignore') === 'true' ||
        (el.closest && el.closest('[data-lg-ignore="true"]'))
      ) {
        continue;
      }
      if (tag !== 'svg' && el.closest && el.closest('svg')) continue;
    }

    const r = el.getBoundingClientRect();
    if (r.bottom < minY || r.top > maxY || r.right < 0 || r.left > vw || r.width <= 1 || r.height <= 1) {
      continue;
    }
    if (!intersectsAnyCluster(r)) continue;

    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const opacity = parseFloat(style.opacity);
    if (opacity === 0) continue;
    if (isHiddenByAncestor(el)) continue;

    const elZ = parseInt(style.zIndex, 10);
    const effZ = Number.isNaN(elZ) ? 0 : elZ;
    const isBelow = Boolean(belowCtx && bgCanvas && isElementBelowBgCanvas(el, effZ, bgCanvas, bgCanvasZ));
    const ctx = isBelow && belowCtx ? belowCtx : aboveCtx;

    ctx.save();
    if (opacity < 1) {
      ctx.globalAlpha *= opacity;
    }
    if (style.filter && style.filter !== 'none' && 'filter' in ctx) {
      ctx.filter = style.filter;
    }
    applyElementTransform(ctx, style, r);

    const isTextClip =
      style.webkitBackgroundClip === 'text' ||
      style.backgroundClip === 'text';

    const gradSpec = extractLinearGradientSpec(style.backgroundImage);

    const compBg = style.backgroundColor;
    const bgGrad = !isTextClip ? buildLinearGradient(gradSpec, r.left, r.top, r.right, r.bottom, ctx) : null;
    const hasBg = !isTextClip && (bgGrad !== null || isVisibleColor(compBg));
    const bWidth = parseFloat(style.borderTopWidth) || 0;
    const bStyle = style.borderTopStyle;
    const bColor = style.borderTopColor;
    const hasBorder = bWidth > 0 && bStyle !== 'none' && isVisibleColor(bColor);

    if (hasBg || hasBorder) {
      const rad = Math.min(parseFloat(style.borderRadius) || 0, r.width * 0.5, r.height * 0.5);
      ctx.beginPath();
      if (rad > 0 && typeof ctx.roundRect === 'function') {
        ctx.roundRect(r.left, r.top, r.width, r.height, rad);
      } else {
        ctx.rect(r.left, r.top, r.width, r.height);
      }

      if (hasBg) {
        ctx.fillStyle = bgGrad || compBg;
        ctx.fill();
        if (isBelow) belowCount++;
        else aboveCount++;
      }
      if (hasBorder) {
        ctx.lineWidth = bWidth;
        ctx.strokeStyle = bColor;
        ctx.stroke();
        if (isBelow) belowCount++;
        else aboveCount++;
      }
    }

    if (tag === 'IMG') {
      drawImageElement(ctx, el as HTMLImageElement, r, style);
      if (isBelow) belowCount++;
      else aboveCount++;
    } else if (tag.toLowerCase() === 'svg') {
      drawSvgElement(ctx, el, r, style);
      if (isBelow) belowCount++;
      else aboveCount++;
    } else if (tag === 'INPUT' || tag === 'TEXTAREA') {
      const inputEl = el as HTMLInputElement | HTMLTextAreaElement;
      const textToShow = inputEl.value || inputEl.placeholder || '';
      if (textToShow.trim().length > 0) {
        const isPlaceholder = !inputEl.value && Boolean(inputEl.placeholder);
        ctx.font = resolveCanvasFont(style);
        ctx.textAlign = 'left';
        ctx.fillStyle = isPlaceholder ? 'rgba(148, 163, 184, 0.7)' : (style.color || '#111827');
        const padLeft = parseFloat(style.paddingLeft) || 8;
        const padTop = parseFloat(style.paddingTop) || 8;
        if (tag === 'TEXTAREA') {
          ctx.textBaseline = 'top';
          ctx.fillText(textToShow, r.left + padLeft, r.top + padTop);
        } else {
          ctx.textBaseline = 'middle';
          ctx.fillText(textToShow, r.left + padLeft, r.top + r.height * 0.5);
        }
        if (isBelow) belowCount++;
        else aboveCount++;
      }
    } else if (range) {
      const fontSize = parseFloat(style.fontSize) || 16;
      for (let c = 0; c < el.childNodes.length; c++) {
        const child = el.childNodes[c];
        if (child.nodeType !== 3 || !child.textContent || !child.textContent.trim()) continue;
        const lines = getLinesFromTextNode(child, range, r, fontSize);
        if (!lines || lines.length === 0) continue;

        const resolvedFont = resolveCanvasFont(style);
        ctx.font = resolvedFont;
        const metrics = getCachedFontMetrics(ctx, resolvedFont);
        ctx.textBaseline = metrics ? 'alphabetic' : 'middle';
        ctx.textAlign = 'left';
        if ('letterSpacing' in ctx && style.letterSpacing && style.letterSpacing !== 'normal') {
          (ctx as any).letterSpacing = style.letterSpacing;
        }

        const totalChars = isTextClip && gradSpec
          ? lines.reduce((acc, l) => acc + (l.text ? l.text.length : 0), 0)
          : 0;
        let cumulativeChars = 0;

        const hasUnderline =
          (style.textDecoration && style.textDecoration.includes('underline')) ||
          (style.textDecorationLine && style.textDecorationLine.includes('underline'));

        for (let l = 0; l < lines.length; l++) {
          const line = lines[l];
          const lr = line.rect;
          const lineLen = line.text ? line.text.length : 0;
          if (lr.bottom < minY || lr.top > maxY) {
            cumulativeChars += lineLen;
            continue;
          }

          if (isTextClip && gradSpec) {
            const tStart = totalChars > 0 ? cumulativeChars / totalChars : 0;
            const tEnd = totalChars > 0 ? (cumulativeChars + lineLen) / totalChars : 1;
            const lineSpan = Math.max(0.001, tEnd - tStart);
            const lineWidth = Math.max(10, lr.right - lr.left);
            const fullVirtualWidth = lineWidth / lineSpan;
            const gradLeft = lr.left - tStart * fullVirtualWidth;
            const gradRight = gradLeft + fullVirtualWidth;
            const textGrad = buildLinearGradient(gradSpec, gradLeft, lr.top, gradRight, lr.bottom, ctx);
            ctx.fillStyle = textGrad || (isVisibleColor(style.color) ? style.color : '#f1f5f9');
          } else {
            ctx.fillStyle = isVisibleColor(style.color) ? style.color : '#111827';
          }

          const textY = metrics
            ? lr.top + (lr.height - (metrics.ascent + metrics.descent)) * 0.5 + metrics.ascent
            : lr.top + lr.height * 0.5;

          if (lr.width > 0) {
            ctx.fillText(line.text, lr.left, textY, lr.width);
          } else {
            ctx.fillText(line.text, lr.left, textY);
          }
          if (isBelow) belowCount++;
          else aboveCount++;

          if (hasUnderline) {
            ctx.save();
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = Math.max(1, Math.round(fontSize * 0.08));
            ctx.beginPath();
            const underlineY = Math.round(lr.bottom - 1.5);
            ctx.moveTo(lr.left, underlineY);
            ctx.lineTo(lr.right, underlineY);
            ctx.stroke();
            ctx.restore();
          }
          cumulativeChars += lineLen;
        }
      }
    }

    ctx.restore();
  }

  aboveCtx.restore();
  if (belowCtx) belowCtx.restore();
  return { belowCount, aboveCount };
}

export function renderGlassSubtreesToCanvas(
  targetCanvas: HTMLCanvasElement | null,
  targetCtx: CanvasRenderingContext2D | null,
  rootElements: Element[] | null,
  dpr: number,
  vw: number,
  vh: number,
  bw: number,
  bh: number,
  scanMinY = -40,
  scanMaxY = 0,
  clusterBoxes: ClusterBox[] | null = null
): DomPaintCounts {
  if (!targetCanvas || !targetCtx || !rootElements || rootElements.length === 0) {
    return { belowCount: 0, aboveCount: 0 };
  }
  const list: Element[] = [];
  for (let i = 0; i < rootElements.length; i++) {
    const root = rootElements[i];
    if (!root) continue;
    list.push(root);
    const descendants = root.querySelectorAll('*');
    for (let j = 0; j < descendants.length; j++) {
      list.push(descendants[j]);
    }
  }
  if (list.length === 0) return { belowCount: 0, aboveCount: 0 };
  const effMaxY = scanMaxY > 0 ? scanMaxY : vh + 40;
  return paintDomSurfaces(
    targetCtx,
    dpr,
    vw,
    bw,
    bh,
    scanMinY,
    effMaxY,
    0,
    clusterBoxes,
    null,
    null,
    null,
    list
  );
}

export function renderDomSurfacesToCache(
  domCacheCanvas: HTMLCanvasElement | null,
  domCacheCtx: CanvasRenderingContext2D | null,
  controllerRegistry: Set<LiquidGlassControllerLike>,
  dpr: number,
  vw: number,
  vh: number,
  bw: number,
  bh: number,
  scanMinY = -40,
  scanMaxY = 0,
  clusterBoxes: ClusterBox[] | null = null,
  domBelowCtx: CanvasRenderingContext2D | null = null,
  bgCanvas: HTMLCanvasElement | null = null,
  originY = 0
): DomPaintCounts {
  if (!domCacheCanvas || !domCacheCtx) return { belowCount: 0, aboveCount: 0 };
  const effMaxY = scanMaxY > 0 ? scanMaxY : vh + 40;
  return paintDomSurfaces(
    domCacheCtx,
    dpr,
    vw,
    bw,
    bh,
    scanMinY,
    effMaxY,
    originY,
    clusterBoxes,
    controllerRegistry,
    domBelowCtx,
    bgCanvas
  );
}
