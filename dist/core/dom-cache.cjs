/**
 * Universal Region-Only DOM Surface Cache Painter
 * Renders visible DOM backgrounds, borders, transforms, filters, images,
 * gradient/solid typography, and inline SVGs strictly within active glass cluster regions,
 * split into below-background-canvas and above-background-canvas layers.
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

/**
 * Splits a CSS argument list by top-level commas (preserving nested parens like oklch(...), rgb(...)).
 */
function splitTopLevelCommas(str) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      parts.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = str.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

const linearGradSpecCache = new Map();

function extractLinearGradientSpec(bgImage) {
  if (!bgImage || !bgImage.includes('linear-gradient(')) return null;
  if (linearGradSpecCache.has(bgImage)) {
    return linearGradSpecCache.get(bgImage);
  }
  const start = bgImage.indexOf('linear-gradient(');
  let depth = 0;
  let end = -1;
  for (let i = start + 15; i < bgImage.length; i++) {
    if (bgImage[i] === '(') depth++;
    else if (bgImage[i] === ')') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) return null;
  const inner = bgImage.slice(start + 16, end);
  const args = splitTopLevelCommas(inner);
  if (args.length < 2) return null;

  let dir = 'to bottom';
  let stopStartIdx = 0;
  const first = args[0].toLowerCase();
  if (first.startsWith('to ') || first.endsWith('deg') || first.endsWith('rad') || first.endsWith('turn')) {
    dir = first;
    stopStartIdx = 1;
  }

  const stops = [];
  for (let i = stopStartIdx; i < args.length; i++) {
    const token = args[i];
    if (!token) continue;
    // Separate optional trailing percentage/length stop position
    const pctMatch = token.match(/\s+([\d.]+)%\s*$/);
    const color = pctMatch ? token.slice(0, pctMatch.index).trim() : token;
    const pos = pctMatch ? Math.max(0, Math.min(1, parseFloat(pctMatch[1]) / 100)) : null;
    if (color) stops.push({ color, pos });
  }
  if (stops.length < 2) return null;

  // Fill missing stop positions evenly
  const last = stops.length - 1;
  for (let i = 0; i < stops.length; i++) {
    if (stops[i].pos === null) {
      stops[i].pos = i / last;
    }
  }
  const spec = { dir, stops };
  if (linearGradSpecCache.size > 256) linearGradSpecCache.clear();
  linearGradSpecCache.set(bgImage, spec);
  return spec;
}

function buildLinearGradient(spec, left, top, right, bottom, ctx) {
  if (!spec) return null;
  const w = Math.max(1, right - left);
  const h = Math.max(1, bottom - top);
  let x0 = left, y0 = top, x1 = left, y1 = bottom;

  const degMatch = spec.dir.match(/^(-?[\d.]+)deg/);
  if (degMatch) {
    const rad = ((parseFloat(degMatch[1]) - 90) * Math.PI) / 180;
    const cx = left + w * 0.5;
    const cy = top + h * 0.5;
    const halfDiag = Math.hypot(w, h) * 0.5;
    x0 = cx - Math.cos(rad) * halfDiag;
    y0 = cy - Math.sin(rad) * halfDiag;
    x1 = cx + Math.cos(rad) * halfDiag;
    y1 = cy + Math.sin(rad) * halfDiag;
  } else if (spec.dir.includes('to right') && spec.dir.includes('bottom')) {
    x0 = left; y0 = top; x1 = right; y1 = bottom;
  } else if (spec.dir.includes('to right')) {
    x0 = left; y0 = top; x1 = right; y1 = top;
  } else if (spec.dir.includes('to left')) {
    x0 = right; y0 = top; x1 = left; y1 = top;
  } else if (spec.dir.includes('to top')) {
    x0 = left; y0 = bottom; x1 = left; y1 = top;
  }

  try {
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < spec.stops.length; i++) {
      grad.addColorStop(spec.stops[i].pos, spec.stops[i].color);
    }
    return grad;
  } catch {
    return null;
  }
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

function getLinesFromTextNode(textNode, range, parentRect, fontSize) {
  const fullText = textNode.textContent || '';
  const trimmed = fullText.trim();
  if (!trimmed) return [];

  // Fast path for single-line text nodes (avoids expensive Range.getClientRects in Safari)
  if (!fullText.includes('\n') && parentRect && parentRect.height <= fontSize * 1.85) {
    try {
      range.selectNodeContents(textNode);
      const rect = range.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        return [{ text: trimmed, rect }];
      }
    } catch {
      return [{ text: trimmed, rect: parentRect }];
    }
  }

  try {
    range.selectNodeContents(textNode);
    const rects = range.getClientRects();
    if (rects.length === 0) {
      if (parentRect && parentRect.width > 0 && parentRect.height > 0) {
        return [{ text: trimmed, rect: parentRect }];
      }
      return [];
    }
    if (rects.length === 1) {
      return [{ text: trimmed, rect: rects[0] }];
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
          curLineText += ' ' + part;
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
    return parentRect ? [{ text: trimmed, rect: parentRect }] : [];
  }
}

function drawImageElement(ctx, img, r, style) {
  if (!img.complete || img.naturalWidth === 0) return;
  try {
    ctx.save();
    let anc = img.parentElement;
    for (let depth = 0; depth < 4 && anc && anc !== document.body; depth++) {
      const ancSt = window.getComputedStyle(anc);
      const ov = ancSt.overflow;
      const ovX = ancSt.overflowX;
      const ovY = ancSt.overflowY;
      if (
        ov === 'hidden' || ov === 'clip' || ov === 'auto' || ov === 'scroll' ||
        ovX === 'hidden' || ovX === 'clip' || ovY === 'hidden' || ovY === 'clip'
      ) {
        const ar = anc.getBoundingClientRect();
        const cw = anc.clientWidth || ar.width;
        const ch = anc.clientHeight || ar.height;
        const ancRad = Math.min(parseFloat(ancSt.borderRadius) || 0, cw * 0.5, ch * 0.5);
        if (ancRad > 0 && typeof ctx.roundRect === 'function') {
          ctx.beginPath();
          ctx.roundRect(ar.left + anc.clientLeft, ar.top + anc.clientTop, cw, ch, ancRad);
          ctx.clip();
        }
      }
      anc = anc.parentElement;
    }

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
      else if (posParts[0] === 'center') posX = 0.5;
      else if (posParts[0].endsWith('%')) {
        const v = parseFloat(posParts[0]);
        if (!Number.isNaN(v)) posX = v / 100;
      }
    }
    if (posParts.length >= 2) {
      if (posParts[1] === 'top') posY = 0;
      else if (posParts[1] === 'bottom') posY = 1;
      else if (posParts[1] === 'center') posY = 0.5;
      else if (posParts[1].endsWith('%')) {
        const v = parseFloat(posParts[1]);
        if (!Number.isNaN(v)) posY = v / 100;
      }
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

const svgGradCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;

function resolveSvgPaint(raw, svg, vbW, vbH, fallbackColor) {
  if (!raw || raw === 'none' || raw === 'transparent') return 'none';
  if (raw === 'currentColor') return fallbackColor || 'none';
  if (raw.startsWith('url(')) {
    const m = raw.match(/url\(\s*["']?#([^"')]+)["']?\s*\)/);
    if (m && svg) {
      const id = m[1];
      let map = svgGradCache ? svgGradCache.get(svg) : null;
      if (map && map.has(id)) {
        return map.get(id);
      }
      let resolved = fallbackColor || 'none';
      if (typeof svg.querySelector === 'function') {
        const gradEl = svg.querySelector(`[id="${id}"]`);
        if (gradEl) {
          const stops = gradEl.querySelectorAll('stop');
          if (stops.length >= 2) {
            const x1 = parseFloat(gradEl.getAttribute('x1') || '0') || 0;
            const y1 = parseFloat(gradEl.getAttribute('y1') || '0') || 0;
            const x2Attr = gradEl.getAttribute('x2');
            const y2Attr = gradEl.getAttribute('y2');
            const x2 = x2Attr !== null ? (x2Attr.includes('%') ? (parseFloat(x2Attr) / 100) * vbW : parseFloat(x2Attr)) : vbW;
            const y2 = y2Attr !== null ? (y2Attr.includes('%') ? (parseFloat(y2Attr) / 100) * vbH : parseFloat(y2Attr)) : 0;
            const parsedStops = [];
            for (let i = 0; i < stops.length; i++) {
              const s = stops[i];
              const offRaw = s.getAttribute('offset') || '0';
              const off = offRaw.includes('%') ? parseFloat(offRaw) / 100 : parseFloat(offRaw);
              parsedStops.push([
                Math.max(0, Math.min(1, Number.isNaN(off) ? 0 : off)),
                s.getAttribute('stop-color') || '#ffffff'
              ]);
            }
            resolved = { x1, y1, x2, y2, parsedStops };
          } else if (stops.length === 1) {
            resolved = stops[0].getAttribute('stop-color') || fallbackColor || 'none';
          }
        }
      }
      if (svgGradCache) {
        if (!map) {
          map = new Map();
          svgGradCache.set(svg, map);
        }
        map.set(id, resolved);
      }
      return resolved;
    }
    return fallbackColor || 'none';
  }
  return raw;
}

function toCanvasStyle(ctx, paint) {
  if (!paint || paint === 'none') return null;
  if (typeof paint === 'string') return paint;
  const g = ctx.createLinearGradient(paint.x1, paint.y1, paint.x2, paint.y2);
  for (let i = 0; i < paint.parsedStops.length; i++) {
    g.addColorStop(paint.parsedStops[i][0], paint.parsedStops[i][1]);
  }
  return g;
}

function drawSvgElement(ctx, svg, r, style) {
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

  const svgAttrStroke = svg.getAttribute('stroke');
  const svgAttrFill = svg.getAttribute('fill');
  const baseStroke =
    svgAttrStroke ||
    (style.stroke && style.stroke !== 'none' ? style.stroke : (style.color || 'currentColor'));
  const hasExplicitStroke = Boolean(
    (svgAttrStroke && svgAttrStroke !== 'none') ||
    (style.stroke && style.stroke !== 'none')
  );
  const baseFill =
    svgAttrFill !== null
      ? svgAttrFill
      : (style.fill && style.fill !== 'none' && !(hasExplicitStroke && style.fill === 'rgb(0, 0, 0)')
          ? style.fill
          : 'none');

  ctx.save();
  ctx.translate(r.left, r.top);
  ctx.scale(r.width / vbW, r.height / vbH);

  const paths = svg.querySelectorAll('path, line, polyline, polygon, circle, rect');
  for (let p = 0; p < paths.length; p++) {
    const child = paths[p];
    const tag = child.tagName.toLowerCase();
    const rawChildStroke = child.getAttribute('stroke');
    const rawChildFill = child.getAttribute('fill');
    const effStroke = resolveSvgPaint(
      rawChildStroke !== null ? rawChildStroke : baseStroke,
      svg,
      vbW,
      vbH,
      style.color
    );
    const effFill = resolveSvgPaint(
      rawChildFill !== null ? rawChildFill : baseFill,
      svg,
      vbW,
      vbH,
      style.color
    );
    const fillStyle = toCanvasStyle(ctx, effFill);
    const strokeStyle = toCanvasStyle(ctx, effStroke);

    ctx.beginPath();

    if (tag === 'path') {
      const d = child.getAttribute('d');
      if (d && typeof Path2D !== 'undefined') {
        try {
          const p2d = new Path2D(d);
          if (fillStyle) {
            ctx.fillStyle = fillStyle;
            ctx.fill(p2d);
          }
          if (strokeStyle) {
            ctx.strokeStyle = strokeStyle;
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

    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = parseFloat(child.getAttribute('stroke-width') || style.strokeWidth || '2');
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  ctx.restore();
}

function getEffectiveZIndex(el) {
  let curr = el;
  while (curr && curr !== document.documentElement) {
    const z = parseInt(window.getComputedStyle(curr).zIndex, 10);
    if (!Number.isNaN(z)) return z;
    curr = curr.parentElement;
  }
  return 0;
}

function isElementBelowBgCanvas(el, elZ, bgCanvas, bgCanvasZ) {
  if (!bgCanvas) return false;
  if (el.contains(bgCanvas)) return true;
  if (elZ !== bgCanvasZ) return elZ < bgCanvasZ;
  const pos = el.compareDocumentPosition(bgCanvas);
  return Boolean(pos & Node.DOCUMENT_POSITION_FOLLOWING);
}

const SKIP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'TITLE', 'BR', 'HR', 'CANVAS'
]);

/**
 * Paints visible DOM elements intersecting [minY, maxY] and clusterBoxes into
 * belowCtx (behind bgCanvas) and aboveCtx (in front of bgCanvas).
 */
exports.paintDomSurfaces = function paintDomSurfaces(
  aboveCtx,
  dpr,
  vw,
  bw,
  bh,
  minY,
  maxY,
  originY,
  clusterBoxes = null,
  controllerRegistry = null,
  belowCtx = null,
  bgCanvas = null,
  onlyElements = null
) {
  if (typeof document === 'undefined' || !document.body) return { belowCount: 0, aboveCount: 0 };

  const initCtx = (c) => {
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
  if (!onlyElements && controllerRegistry) {
    for (const ctrl of controllerRegistry) {
      if (ctrl && ctrl.element) glassElements.add(ctrl.element);
    }
  }
  const isGlassOrDescendant = (node) => {
    if (onlyElements) return false;
    for (const g of glassElements) {
      if (g === node || g.contains(node)) return true;
    }
    return false;
  };

  const bgCanvasZ = bgCanvas ? getEffectiveZIndex(bgCanvas) : -9999;
  const range = typeof document.createRange === 'function' ? document.createRange() : null;
  let allEls;
  if (onlyElements) {
    allEls = onlyElements;
  } else {
    allEls = [];
    const visit = (node) => {
      const children = node.children;
      if (!children) return;
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        const tag = child.tagName;
        if (SKIP_TAGS.has(tag)) continue;
        if (isGlassOrDescendant(child)) continue;
        if (child.getAttribute('data-lg-ignore') === 'true') continue;

        const r = child.getBoundingClientRect();
        // Skip entire off-screen subtrees that cannot intersect the active scan band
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
  const hiddenAncCache = new Map();
  const isHiddenByAncestor = (el) => {
    let cur = el.parentElement;
    const chain = [];
    let hidden = false;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (hiddenAncCache.has(cur)) {
        hidden = hiddenAncCache.get(cur);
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
    const isBelow = belowCtx && bgCanvas && isElementBelowBgCanvas(el, effZ, bgCanvas, bgCanvasZ);
    const ctx = isBelow ? belowCtx : aboveCtx;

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

    // 1. Background & border (skip background fill when background-clip: text is active)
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

    // 2. Media & vector elements
    if (tag === 'IMG') {
      drawImageElement(ctx, el, r, style);
      if (isBelow) belowCount++;
      else aboveCount++;
    } else if (tag.toLowerCase() === 'svg') {
      drawSvgElement(ctx, el, r, style);
      if (isBelow) belowCount++;
      else aboveCount++;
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
        if (isBelow) belowCount++;
        else aboveCount++;
      }
    } else if (range) {
      // 3. Direct text nodes (supports both solid color and background-clip: text gradients)
      const fontSize = parseFloat(style.fontSize) || 16;
      for (let c = 0; c < el.childNodes.length; c++) {
        const child = el.childNodes[c];
        if (child.nodeType !== 3 || !child.textContent || !child.textContent.trim()) continue;
        const lines = getLinesFromTextNode(child, range, r, fontSize);
        if (!lines || lines.length === 0) continue;

        ctx.font = resolveCanvasFont(style);
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        if ('letterSpacing' in ctx && style.letterSpacing && style.letterSpacing !== 'normal') {
          ctx.letterSpacing = style.letterSpacing;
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

          if (lr.width > 0) {
            ctx.fillText(line.text, lr.left, lr.top, lr.width);
          } else {
            ctx.fillText(line.text, lr.left, lr.top);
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

exports.renderGlassSubtreesToCanvas = function renderGlassSubtreesToCanvas(
  targetCanvas,
  targetCtx,
  rootElements,
  dpr,
  vw,
  vh,
  bw,
  bh,
  scanMinY = -40,
  scanMaxY = 0,
  clusterBoxes = null
) {
  if (!targetCanvas || !targetCtx || !rootElements || rootElements.length === 0) {
    return { belowCount: 0, aboveCount: 0 };
  }
  const list = [];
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
  clusterBoxes = null,
  domBelowCtx = null,
  bgCanvas = null,
  originY = 0
) {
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
