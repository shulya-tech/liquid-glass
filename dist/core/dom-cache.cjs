/**
 * Universal Region-Only DOM Surface Cache Painter
 * Renders visible DOM backgrounds, borders, shadows, transforms, filters, images,
 * typography, and inline SVGs strictly within active glass cluster regions.
 */

function resolveCanvasFont(style) {
  const weight = style.fontWeight || '400';
  const size = style.fontSize || '16px';
  let family = style.fontFamily || 'sans-serif';

  family = family.replace(/var\([^)]+\),?\s*/g, '');
  family = family.replace(/^,\s*|,\s*$/g, '').trim();
  if (!family) {
    family = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  }
  return `${weight} ${size} ${family}`;
}

function isVisibleColor(col) {
  return Boolean(col && col !== 'transparent' && col !== 'rgba(0, 0, 0, 0)' && col !== 'none');
}

function parseLinearGradient(bgImage, r, ctx) {
  if (!bgImage || !bgImage.includes('linear-gradient')) return null;
  const start = bgImage.indexOf('linear-gradient(');
  if (start === -1) return null;
  const inner = bgImage.slice(start + 16, bgImage.lastIndexOf(')'));
  const colorMatches = inner.match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g);
  if (!colorMatches || colorMatches.length < 2) return null;

  let x0 = r.left;
  let y0 = r.top;
  let x1 = r.left;
  let y1 = r.bottom;

  const angleMatch = inner.match(/^(-?[\d.]+)deg/);
  if (angleMatch) {
    const rad = ((parseFloat(angleMatch[1]) - 90) * Math.PI) / 180;
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    const halfDiag = Math.hypot(r.width, r.height) * 0.5;
    x0 = cx - Math.cos(rad) * halfDiag;
    y0 = cy - Math.sin(rad) * halfDiag;
    x1 = cx + Math.cos(rad) * halfDiag;
    y1 = cy + Math.sin(rad) * halfDiag;
  } else if (inner.includes('to right')) {
    x0 = r.left; y0 = r.top; x1 = r.right; y1 = r.top;
  } else if (inner.includes('to left')) {
    x0 = r.right; y0 = r.top; x1 = r.left; y1 = r.top;
  } else if (inner.includes('to bottom right')) {
    x0 = r.left; y0 = r.top; x1 = r.right; y1 = r.bottom;
  }

  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  const last = colorMatches.length - 1;
  for (let i = 0; i < colorMatches.length; i++) {
    grad.addColorStop(i / last, colorMatches[i]);
  }
  return grad;
}

function applyElementTransform(ctx, style, r) {
  const tf = style.transform;
  if (!tf || tf === 'none' || typeof DOMMatrix === 'undefined') return;
  try {
    const m = new DOMMatrix(tf);
    if (m.isIdentity) return;
    let ox = r.left + r.width * 0.5;
    let oy = r.top + r.height * 0.5;
    if (style.transformOrigin) {
      const parts = style.transformOrigin.split(/\s+/);
      if (parts.length >= 2) {
        const px = parseFloat(parts[0]);
        const py = parseFloat(parts[1]);
        if (!Number.isNaN(px)) ox = r.left + px;
        if (!Number.isNaN(py)) oy = r.top + py;
      }
    }
    ctx.translate(ox, oy);
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    ctx.translate(-ox, -oy);
  } catch {
    // Ignore malformed transform
  }
}

function getLinesFromTextNode(textNode, range) {
  const fullText = textNode.textContent || '';
  if (!fullText.trim()) return [];

  try {
    range.selectNodeContents(textNode);
    const rects = range.getClientRects();
    if (rects.length === 0) {
      const pRect = textNode.parentElement ? textNode.parentElement.getBoundingClientRect() : null;
      if (pRect && pRect.width > 0 && pRect.height > 0) {
        return [{ text: fullText.trim(), rect: pRect }];
      }
      return [];
    }
    if (rects.length === 1) {
      return [{ text: fullText.trim(), rect: rects[0] }];
    }

    const parts = fullText.split(/(\s+)/);
    const lines = [];
    let curLineText = '';
    let curLineRect = null;
    let charOffset = 0;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const partLen = part.length;
      if (!partLen) continue;

      if (part.trim().length > 0) {
        range.setStart(textNode, charOffset);
        range.setEnd(textNode, charOffset + partLen);
        const wordRect = range.getBoundingClientRect();

        if (!curLineRect) {
          curLineRect = {
            left: wordRect.left,
            top: wordRect.top,
            right: wordRect.right,
            bottom: wordRect.bottom,
            width: wordRect.width,
            height: wordRect.height
          };
          curLineText = part;
        } else if (Math.abs(wordRect.top - curLineRect.top) < Math.max(8, wordRect.height * 0.5)) {
          curLineText += part;
          curLineRect.left = Math.min(curLineRect.left, wordRect.left);
          curLineRect.right = Math.max(curLineRect.right, wordRect.right);
          curLineRect.bottom = Math.max(curLineRect.bottom, wordRect.bottom);
          curLineRect.width = curLineRect.right - curLineRect.left;
          curLineRect.height = Math.max(curLineRect.height, wordRect.height);
        } else {
          if (curLineText.trim()) {
            lines.push({ text: curLineText.trim(), rect: curLineRect });
          }
          curLineRect = {
            left: wordRect.left,
            top: wordRect.top,
            right: wordRect.right,
            bottom: wordRect.bottom,
            width: wordRect.width,
            height: wordRect.height
          };
          curLineText = part;
        }
      } else if (curLineRect) {
        curLineText += part;
      }
      charOffset += partLen;
    }

    if (curLineText.trim() && curLineRect) {
      lines.push({ text: curLineText.trim(), rect: curLineRect });
    }
    return lines;
  } catch {
    const r = textNode.parentElement ? textNode.parentElement.getBoundingClientRect() : null;
    return r ? [{ text: fullText.trim(), rect: r }] : [];
  }
}

function drawImageElement(ctx, img, r, style) {
  if (!img.complete || img.naturalWidth === 0) return;
  try {
    ctx.save();
    const rad = Math.min(parseFloat(style.borderRadius) || 0, r.width * 0.5, r.height * 0.5);
    if (rad > 0 && typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(r.left, r.top, r.width, r.height, rad);
      ctx.clip();
    }

    const objectFit = style.objectFit || 'fill';
    const objectPos = style.objectPosition || '50% 50%';
    let posX = 0.5;
    let posY = 0.5;
    const posParts = objectPos.trim().split(/\s+/);
    if (posParts.length >= 1) {
      if (posParts[0] === 'left') posX = 0;
      else if (posParts[0] === 'right') posX = 1;
      else if (posParts[0].endsWith('%')) posX = (parseFloat(posParts[0]) || 50) / 100;
    }
    if (posParts.length >= 2) {
      if (posParts[1] === 'top') posY = 0;
      else if (posParts[1] === 'bottom') posY = 1;
      else if (posParts[1].endsWith('%')) posY = (parseFloat(posParts[1]) || 50) / 100;
    }

    const nw = img.naturalWidth || r.width;
    const nh = img.naturalHeight || r.height;
    let sx = 0, sy = 0, sw = nw, sh = nh;
    let dx = r.left, dy = r.top, dw = r.width, dh = r.height;

    if (objectFit === 'cover' && nw > 0 && nh > 0 && dw > 0 && dh > 0) {
      const imgAspect = nw / nh;
      const boxAspect = dw / dh;
      if (imgAspect > boxAspect) {
        sh = nh;
        sw = nh * boxAspect;
        sx = (nw - sw) * posX;
      } else {
        sw = nw;
        sh = nw / boxAspect;
        sy = (nh - sh) * posY;
      }
    } else if (objectFit === 'contain' && nw > 0 && nh > 0 && dw > 0 && dh > 0) {
      const imgAspect = nw / nh;
      const boxAspect = dw / dh;
      if (imgAspect > boxAspect) {
        const scaledH = dw / imgAspect;
        dy = r.top + (dh - scaledH) * posY;
        dh = scaledH;
      } else {
        const scaledW = dh * imgAspect;
        dx = r.left + (dw - scaledW) * posX;
        dw = scaledW;
      }
    }

    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    ctx.restore();
  } catch {
    ctx.restore();
  }
}

function drawSvgElement(ctx, svg, r, style) {
  const strokeCol = style.stroke && style.stroke !== 'none' ? style.stroke : (style.color || 'currentColor');
  const fillCol = style.fill && style.fill !== 'none' ? style.fill : 'none';

  let vbW = 24;
  let vbH = 24;
  const vb = svg.getAttribute('viewBox');
  if (vb) {
    const parts = vb.trim().split(/[\s,]+/);
    if (parts.length === 4) {
      vbW = parseFloat(parts[2]) || 24;
      vbH = parseFloat(parts[3]) || 24;
    }
  }

  ctx.save();
  ctx.translate(r.left, r.top);
  ctx.scale(r.width / vbW, r.height / vbH);

  const paths = svg.querySelectorAll('path, line, polyline, polygon, circle, rect');
  for (let p = 0; p < paths.length; p++) {
    const child = paths[p];
    const tag = child.tagName.toLowerCase();
    ctx.beginPath();

    if (tag === 'path') {
      const d = child.getAttribute('d');
      if (d && typeof Path2D !== 'undefined') {
        try {
          const p2d = new Path2D(d);
          if (fillCol !== 'none') {
            ctx.fillStyle = fillCol;
            ctx.fill(p2d);
          }
          if (strokeCol !== 'none') {
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = parseFloat(child.getAttribute('stroke-width') || style.strokeWidth || '2');
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke(p2d);
          }
          continue;
        } catch {
          // fallback
        }
      }
    } else if (tag === 'line') {
      ctx.moveTo(parseFloat(child.getAttribute('x1') || '0'), parseFloat(child.getAttribute('y1') || '0'));
      ctx.lineTo(parseFloat(child.getAttribute('x2') || '0'), parseFloat(child.getAttribute('y2') || '0'));
    } else if (tag === 'circle') {
      ctx.arc(
        parseFloat(child.getAttribute('cx') || '0'),
        parseFloat(child.getAttribute('cy') || '0'),
        parseFloat(child.getAttribute('r') || '0'),
        0,
        Math.PI * 2
      );
    } else if (tag === 'rect') {
      ctx.rect(
        parseFloat(child.getAttribute('x') || '0'),
        parseFloat(child.getAttribute('y') || '0'),
        parseFloat(child.getAttribute('width') || '0'),
        parseFloat(child.getAttribute('height') || '0')
      );
    }

    if (fillCol !== 'none') {
      ctx.fillStyle = fillCol;
      ctx.fill();
    }
    if (strokeCol !== 'none') {
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = parseFloat(child.getAttribute('stroke-width') || style.strokeWidth || '2');
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  ctx.restore();
}

const SKIP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'TITLE', 'BR', 'HR', 'CANVAS'
]);

/**
 * Paints visible DOM elements intersecting [minY, maxY] and clusterBoxes into ctx
 * using their true computed CSS styles (radius, colors, gradients, opacity, filter, transform).
 */
exports.paintDomSurfaces = function paintDomSurfaces(
  ctx,
  dpr,
  vw,
  bw,
  bh,
  minY,
  maxY,
  originY,
  clusterBoxes = null,
  controllerRegistry = null
) {
  if (typeof document === 'undefined' || !document.body) return;

  ctx.clearRect(0, 0, bw, bh);
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.translate(0, -originY);

  if (clusterBoxes && clusterBoxes.length > 0) {
    ctx.beginPath();
    for (let b = 0; b < clusterBoxes.length; b++) {
      const box = clusterBoxes[b];
      ctx.rect(box.left, box.top - originY, box.right - box.left, box.bottom - box.top);
    }
    ctx.clip();
  }

  const intersectsAnyCluster = (r) => {
    if (!clusterBoxes || clusterBoxes.length === 0) return true;
    for (let i = 0; i < clusterBoxes.length; i++) {
      const b = clusterBoxes[i];
      if (!(r.left > b.right || r.right < b.left || r.top > b.bottom || r.bottom < b.top)) {
        return true;
      }
    }
    return false;
  };

  const glassElements = new Set();
  if (controllerRegistry) {
    for (const ctrl of controllerRegistry) {
      if (ctrl && ctrl.element) glassElements.add(ctrl.element);
    }
  }

  const range = typeof document.createRange === 'function' ? document.createRange() : null;
  const allEls = document.body.querySelectorAll('*');
  let paintedCount = 0;

  for (let i = 0; i < allEls.length; i++) {
    const el = allEls[i];
    const tag = el.tagName;
    if (SKIP_TAGS.has(tag)) continue;
    if (glassElements.has(el)) continue;
    if (el.getAttribute('data-lg-ignore') === 'true') continue;
    if (tag !== 'svg' && el.closest && el.closest('svg')) continue;

    const r = el.getBoundingClientRect();
    if (r.bottom < minY || r.top > maxY || r.right < 0 || r.left > vw || r.width <= 1 || r.height <= 1) {
      continue;
    }
    if (!intersectsAnyCluster(r)) continue;

    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const opacity = parseFloat(style.opacity);
    if (opacity === 0) continue;

    ctx.save();
    if (opacity < 1) {
      ctx.globalAlpha *= opacity;
    }
    if (style.filter && style.filter !== 'none' && 'filter' in ctx) {
      ctx.filter = style.filter;
    }
    applyElementTransform(ctx, style, r);

    // 1. Background, box-shadow & border
    const compBg = style.backgroundColor;
    const bgGrad = parseLinearGradient(style.backgroundImage, r, ctx);
    const hasBg = bgGrad !== null || isVisibleColor(compBg);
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
        paintedCount++;
      }
      if (hasBorder) {
        ctx.lineWidth = bWidth;
        ctx.strokeStyle = bColor;
        ctx.stroke();
        paintedCount++;
      }
    }

    // 2. Media & vector elements
    if (tag === 'IMG') {
      drawImageElement(ctx, el, r, style);
      paintedCount++;
    } else if (tag.toLowerCase() === 'svg') {
      drawSvgElement(ctx, el, r, style);
      paintedCount++;
    } else if (tag === 'INPUT' || tag === 'TEXTAREA') {
      const textToShow = el.value || el.placeholder || '';
      if (textToShow.trim().length > 0) {
        const isPlaceholder = !el.value && Boolean(el.placeholder);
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
      }
    } else if (range) {
      // 3. Direct text nodes of this element in exact DOM paint order
      for (let c = 0; c < el.childNodes.length; c++) {
        const child = el.childNodes[c];
        if (child.nodeType !== 3 || !child.textContent || !child.textContent.trim()) continue;
        const lines = getLinesFromTextNode(child, range);
        if (!lines || lines.length === 0) continue;

        ctx.font = resolveCanvasFont(style);
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        if ('letterSpacing' in ctx && style.letterSpacing && style.letterSpacing !== 'normal') {
          ctx.letterSpacing = style.letterSpacing;
        }
        ctx.fillStyle = isVisibleColor(style.color) ? style.color : '#111827';

        const hasUnderline =
          (style.textDecoration && style.textDecoration.includes('underline')) ||
          (style.textDecorationLine && style.textDecorationLine.includes('underline'));

        for (let l = 0; l < lines.length; l++) {
          const line = lines[l];
          const lr = line.rect;
          if (lr.bottom < minY || lr.top > maxY) continue;
          ctx.fillText(line.text, lr.left, lr.top);
          paintedCount++;
          if (hasUnderline) {
            ctx.save();
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = Math.max(1, Math.round((parseFloat(style.fontSize) || 14) * 0.08));
            ctx.beginPath();
            const underlineY = Math.round(lr.bottom - 1.5);
            ctx.moveTo(lr.left, underlineY);
            ctx.lineTo(lr.right, underlineY);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    ctx.restore();
  }

  ctx.restore();
  return paintedCount;
}

exports.renderDomSurfacesToCache = function renderDomSurfacesToCache(
  domCacheCanvas,
  domCacheCtx,
  controllerRegistry,
  dpr,
  vw,
  vh,
  bw,
  bh,
  scanMinY = -40,
  scanMaxY = 0,
  clusterBoxes = null
) {
  if (!domCacheCanvas || !domCacheCtx) return 0;
  const effMaxY = scanMaxY > 0 ? scanMaxY : vh + 40;
  return paintDomSurfaces(
    domCacheCtx,
    dpr,
    vw,
    bw,
    bh,
    scanMinY,
    effMaxY,
    0,
    clusterBoxes,
    controllerRegistry
  );
}
