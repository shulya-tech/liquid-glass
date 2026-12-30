/**
 * Text Line Extraction, Image (<img>) & Inline SVG Painters for DOM Surface Caching
 */

export interface TextLine {
  text: string;
  rect: {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
  };
}

export function getLinesFromTextNode(
  textNode: Node,
  range: Range,
  parentRect: DOMRect,
  fontSize: number
): TextLine[] {
  const fullText = textNode.textContent || '';
  const trimmed = fullText.trim();
  if (!trimmed) return [];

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
    const lines: TextLine[] = [];
    let curLineText = '';
    let curLineRect: TextLine['rect'] | null = null;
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

export function drawImageElement(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  r: DOMRect,
  style: CSSStyleDeclaration
): void {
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
    let sx = 0;
    let sy = 0;
    let sw = nw;
    let sh = nh;
    let dx = r.left;
    let dy = r.top;
    let dw = r.width;
    let dh = r.height;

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

interface SvgGradDef {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  parsedStops: Array<[number, string]>;
}

const svgGradCache = typeof WeakMap !== 'undefined' ? new WeakMap<Element, Map<string, string | SvgGradDef>>() : null;

function resolveSvgPaint(
  raw: string | null,
  svg: Element,
  vbW: number,
  vbH: number,
  fallbackColor: string
): string | SvgGradDef {
  if (!raw || raw === 'none' || raw === 'transparent') return 'none';
  if (raw === 'currentColor') return fallbackColor || 'none';
  if (raw.startsWith('url(')) {
    const m = raw.match(/url\(\s*["']?#([^"')]+)["']?\s*\)/);
    if (m && svg) {
      const id = m[1];
      let map = svgGradCache ? svgGradCache.get(svg) : null;
      if (map && map.has(id)) {
        return map.get(id)!;
      }
      let resolved: string | SvgGradDef = fallbackColor || 'none';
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
            const parsedStops: Array<[number, string]> = [];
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

function toCanvasStyle(
  ctx: CanvasRenderingContext2D,
  paint: string | SvgGradDef | null
): string | CanvasGradient | null {
  if (!paint || paint === 'none') return null;
  if (typeof paint === 'string') return paint;
  const g = ctx.createLinearGradient(paint.x1, paint.y1, paint.x2, paint.y2);
  for (let i = 0; i < paint.parsedStops.length; i++) {
    g.addColorStop(paint.parsedStops[i][0], paint.parsedStops[i][1]);
  }
  return g;
}

export function drawSvgElement(
  ctx: CanvasRenderingContext2D,
  svg: Element,
  r: DOMRect,
  style: CSSStyleDeclaration
): void {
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
    (style.stroke && style.stroke !== 'none' ? style.stroke : style.color || 'currentColor');
  const hasExplicitStroke = Boolean(
    (svgAttrStroke && svgAttrStroke !== 'none') ||
      (style.stroke && style.stroke !== 'none')
  );
  const baseFill =
    svgAttrFill !== null
      ? svgAttrFill
      : style.fill && style.fill !== 'none' && !(hasExplicitStroke && style.fill === 'rgb(0, 0, 0)')
      ? style.fill
      : 'none';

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
