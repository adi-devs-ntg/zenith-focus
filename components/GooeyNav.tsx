import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import './GooeyNav.css';

export interface GooeyNavItem {
  id?: string;
  label: string;
  href?: string;
  icon?: React.ReactNode;
  ariaLabel?: string;
}

export interface GooeyNavProps {
  items: GooeyNavItem[];
  activeIndex?: number;
  initialActiveIndex?: number;
  onChange?: (index: number, item: GooeyNavItem) => void;
  orientation?: 'horizontal' | 'vertical';
  iconOnly?: boolean;
  showLabel?: boolean;
  frame?: boolean;
  theme?: 'dark' | 'light';
  color?: string;
  activeColor?: string;
  particleCount?: number;
  spread?: number;
  animationTime?: number;
  timeVariance?: number;
  gooeyness?: number;
  wobble?: number;
  hoverEffect?: boolean;
  className?: string;
}

interface Droplet {
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  r: number;
  delay: number;
  duration: number;
  arcOffset: number;
  phase: number;
}

interface PillRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MAX_DROPS = 24;

const VERT_SRC = `#version 300 es
in vec2 a_pos;
uniform vec2 u_size;
out vec2 v_px;
void main() {
  vec2 uv = a_pos * 0.5 + 0.5;
  v_px = vec2(uv.x * u_size.x, (1.0 - uv.y) * u_size.y);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 v_px;
uniform vec4 u_pill;
uniform float u_radius;
uniform vec3 u_color;
uniform float u_gooey;
uniform int u_count;
uniform vec3 u_drops[${MAX_DROPS}];
out vec4 fragColor;

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float smin(float a, float b, float k) {
  if (k <= 0.001) return min(a, b);
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

void main() {
  float d = sdRoundBox(v_px - u_pill.xy, u_pill.zw, u_radius);
  for (int i = 0; i < ${MAX_DROPS}; i++) {
    if (i >= u_count) break;
    float r = u_drops[i].z;
    if (r > 0.05) {
      float dd = length(v_px - u_drops[i].xy) - r;
      d = smin(d, dd, u_gooey);
    }
  }
  float alpha = 1.0 - smoothstep(-0.8, 0.8, d);
  if (alpha <= 0.002) discard;
  fragColor = vec4(u_color * alpha, alpha);
}`;

function parseCssColorToRgb01(raw: string): [number, number, number] {
  const s = (raw || '').trim();
  if (s.startsWith('#')) {
    let hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      hex = hex
        .slice(0, 3)
        .split('')
        .map((c) => c + c)
        .join('');
    }
    if (hex.length >= 6) {
      const n = parseInt(hex.slice(0, 6), 16);
      if (!Number.isNaN(n)) {
        return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
      }
    }
  }
  const rgbMatch = s.match(/rgba?\(\s*(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)/i);
  if (rgbMatch) {
    return [
      Math.min(1, parseFloat(rgbMatch[1]) / 255),
      Math.min(1, parseFloat(rgbMatch[2]) / 255),
      Math.min(1, parseFloat(rgbMatch[3]) / 255),
    ];
  }
  return [1, 91 / 255, 31 / 255];
}

function resolveCssColor(el: HTMLElement | null, value: string | undefined, fallbackVar: string, fallbackHex: string): string {
  const target = value?.trim();
  const pickFromStyle = (varName: string): string => {
    if (typeof window === 'undefined') return '';
    if (el) {
      const localVal = getComputedStyle(el).getPropertyValue(varName).trim();
      if (localVal) return localVal;
    }
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  };

  if (target) {
    if (target.startsWith('var(')) {
      const inner = target.slice(4, -1).split(',')[0].trim();
      const resolved = pickFromStyle(inner);
      if (resolved) return resolved;
    } else {
      return target;
    }
  }
  return pickFromStyle(fallbackVar) || fallbackHex;
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function measureButtonRect(btn: HTMLElement, container: HTMLElement): PillRect {
  let x = 0;
  let y = 0;
  let cur: HTMLElement | null = btn;
  while (cur && cur !== container) {
    x += cur.offsetLeft;
    y += cur.offsetTop;
    cur = cur.offsetParent as HTMLElement | null;
  }
  return { x, y, w: btn.offsetWidth, h: btn.offsetHeight };
}

export const GooeyNav: React.FC<GooeyNavProps> = ({
  items,
  activeIndex: controlledActiveIndex,
  initialActiveIndex = 0,
  onChange,
  orientation = 'horizontal',
  iconOnly = false,
  showLabel = true,
  frame = true,
  theme = 'dark',
  color,
  activeColor,
  particleCount = 10,
  spread = 24,
  animationTime = 520,
  timeVariance = 220,
  gooeyness = 0.35,
  wobble = 0.18,
  hoverEffect = true,
  className = '',
}) => {
  const isVertical = orientation === 'vertical';
  const hideLabels = iconOnly || !showLabel;
  const pad = isVertical ? 26 : 36;
  const cornerRadius = iconOnly ? 26 : 999;

  const isControlled = controlledActiveIndex !== undefined;
  const [internalIndex, setInternalIndex] = useState(initialActiveIndex);
  const currentIndex = Math.max(0, Math.min(items.length - 1, isControlled ? controlledActiveIndex : internalIndex));

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [webglReady, setWebglReady] = useState(true);
  const [isLiteOrReduced, setIsLiteOrReduced] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    return reduced || document.body.classList.contains('lite-mode');
  });

  const [resolvedAccent, setResolvedAccent] = useState('#FF5B1F');
  const [resolvedOnAccent, setResolvedOnAccent] = useState('#FFFFFF');
  const [fallbackRect, setFallbackRect] = useState<PillRect>({ x: 0, y: 0, w: 52, h: 52 });

  // WebGL & animation mutable refs
  const glStateRef = useRef<{
    gl: WebGL2RenderingContext;
    program: WebGLProgram;
    vao: WebGLVertexArrayObject;
    uSize: WebGLUniformLocation | null;
    uPill: WebGLUniformLocation | null;
    uRadius: WebGLUniformLocation | null;
    uColor: WebGLUniformLocation | null;
    uGooey: WebGLUniformLocation | null;
    uCount: WebGLUniformLocation | null;
    uDrops: WebGLUniformLocation | null;
  } | null>(null);

  const animRef = useRef<{
    currentRect: PillRect | null;
    fromRect: PillRect | null;
    targetRect: PillRect | null;
    startTime: number;
    pendingFirstFrame: boolean;
    moveDuration: number;
    drops: Droplet[];
    maxEndTime: number;
    rafId: number | null;
    lastIndex: number;
    colorRgb: [number, number, number];
  }>({
    currentRect: null,
    fromRect: null,
    targetRect: null,
    startTime: 0,
    pendingFirstFrame: false,
    moveDuration: 380,
    drops: [],
    maxEndTime: 0,
    rafId: null,
    lastIndex: currentIndex,
    colorRgb: [1, 91 / 255, 31 / 255],
  });

  const syncThemeColors = useCallback(() => {
    const el = containerRef.current;
    const accent = resolveCssColor(el, color, '--accent', '#FF5B1F');
    const onAccent = resolveCssColor(el, activeColor, '--accent-on', '#FFFFFF');
    setResolvedAccent(accent);
    setResolvedOnAccent(onAccent);
    animRef.current.colorRgb = parseCssColorToRgb01(accent);
  }, [color, activeColor]);

  // Watch theme / accent / lite-mode / reduced-motion changes
  useEffect(() => {
    syncThemeColors();

    const updateLite = () => {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
      setIsLiteOrReduced(reduced || document.body.classList.contains('lite-mode'));
    };
    updateLite();

    const observer = new MutationObserver(() => {
      syncThemeColors();
      updateLite();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-accent', 'class', 'style'],
    });
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const onStorage = () => {
      syncThemeColors();
      updateLite();
    };
    window.addEventListener('storage', onStorage);

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    mq?.addEventListener?.('change', updateLite);

    return () => {
      observer.disconnect();
      window.removeEventListener('storage', onStorage);
      mq?.removeEventListener?.('change', updateLite);
    };
  }, [syncThemeColors, theme]);

  const applyOverlayClip = useCallback((rect: PillRect) => {
    const overlay = overlayRef.current;
    const container = containerRef.current;
    if (!overlay || !container) return;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw <= 0 || ch <= 0) return;
    const top = Math.max(0, rect.y);
    const left = Math.max(0, rect.x);
    const right = Math.max(0, cw - (rect.x + rect.w));
    const bottom = Math.max(0, ch - (rect.y + rect.h));
    overlay.style.clipPath = `inset(${top.toFixed(1)}px ${right.toFixed(1)}px ${bottom.toFixed(1)}px ${left.toFixed(1)}px round ${cornerRadius}px)`;
  }, [cornerRadius]);

  const renderWebGLFrame = useCallback(
    (now: number): boolean => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      const glState = glStateRef.current;
      const st = animRef.current;
      if (!container || !canvas || !glState || !st.targetRect) return false;

      const cw = container.clientWidth;
      const ch = container.clientHeight;
      if (cw <= 0 || ch <= 0) return false;

      const fullW = cw + pad * 2;
      const fullH = ch + pad * 2;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(fullW * dpr);
      const targetH = Math.round(fullH * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      if (st.pendingFirstFrame) {
        st.startTime = now;
        st.pendingFirstFrame = false;
      }
      const elapsed = now - st.startTime;
      const moveT = st.fromRect ? Math.min(1, Math.max(0, elapsed / st.moveDuration)) : 1;
      // Smooth ease-out curve for crisp, liquid pill travel
      const ease = moveT >= 1 ? 1 : 1 - Math.pow(1 - moveT, 3.2);

      const from = st.fromRect || st.targetRect;
      const to = st.targetRect;

      const curX = from.x + (to.x - from.x) * ease;
      const curY = from.y + (to.y - from.y) * ease;
      const curW = from.w + (to.w - from.w) * ease;
      const curH = from.h + (to.h - from.h) * ease;

      // Velocity-based wobble along travel axis
      const wobbleEnv = moveT < 1 ? Math.sin(moveT * Math.PI) * wobble : 0;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const verticalBias = Math.abs(dy) >= Math.abs(dx);
      const stretchX = verticalBias ? 1 - wobbleEnv * 0.25 : 1 + wobbleEnv * 0.38;
      const stretchY = verticalBias ? 1 + wobbleEnv * 0.38 : 1 - wobbleEnv * 0.25;

      const drawW = curW * stretchX;
      const drawH = curH * stretchY;
      const cx = curX + curW * 0.5 + pad;
      const cy = curY + curH * 0.5 + pad;

      st.currentRect = { x: curX, y: curY, w: curW, h: curH };
      applyOverlayClip({
        x: curX + (curW - drawW) * 0.5,
        y: curY + (curH - drawH) * 0.5,
        w: drawW,
        h: drawH,
      });

      const dropArray = new Float32Array(MAX_DROPS * 3);
      let activeDrops = 0;

      for (let i = 0; i < st.drops.length && activeDrops < MAX_DROPS; i++) {
        const dr = st.drops[i];
        const dt = elapsed - dr.delay;
        if (dt < 0 || dt > dr.duration) continue;
        const p = dt / dr.duration;
        const pEase = 1 - Math.pow(1 - p, 2);

        const baseX = dr.sx + (dr.ex - dr.sx) * pEase;
        const baseY = dr.sy + (dr.ey - dr.sy) * pEase;
        const wobbleShift = Math.sin(p * Math.PI * 2 + dr.phase) * dr.arcOffset * Math.sin(p * Math.PI);

        const px = baseX + (verticalBias ? wobbleShift : 0) + pad;
        const py = baseY + (verticalBias ? 0 : wobbleShift) + pad;
        const radius = dr.r * Math.sin(p * Math.PI);

        if (radius > 0.1) {
          dropArray[activeDrops * 3] = px;
          dropArray[activeDrops * 3 + 1] = py;
          dropArray[activeDrops * 3 + 2] = radius;
          activeDrops++;
        }
      }

      const { gl, program, vao, uSize, uPill, uRadius, uColor, uGooey, uCount, uDrops } = glState;
      gl.viewport(0, 0, targetW, targetH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform2f(uSize, fullW, fullH);
      gl.uniform4f(uPill, cx, cy, drawW * 0.5, drawH * 0.5);
      gl.uniform1f(uRadius, cornerRadius);
      gl.uniform3f(uColor, st.colorRgb[0], st.colorRgb[1], st.colorRgb[2]);
      gl.uniform1f(uGooey, Math.max(0.05, gooeyness) * 32);
      gl.uniform1i(uCount, activeDrops);
      gl.uniform3fv(uDrops, dropArray);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      return moveT < 1 || elapsed < st.maxEndTime;
    },
    [pad, cornerRadius, gooeyness, wobble, applyOverlayClip]
  );

  const scheduleAnimation = useCallback(() => {
    const st = animRef.current;
    if (st.rafId !== null) return;
    const step = (ts: number) => {
      const keepGoing = renderWebGLFrame(ts);
      if (keepGoing) {
        st.rafId = requestAnimationFrame(step);
      } else {
        st.rafId = null;
        st.drops = [];
      }
    };
    st.rafId = requestAnimationFrame(step);
  }, [renderWebGLFrame]);

  // Initialize WebGL2 shader engine once (skipped when lite-mode is active)
  useEffect(() => {
    if (isLiteOrReduced) {
      if (animRef.current.rafId !== null) {
        cancelAnimationFrame(animRef.current.rafId);
        animRef.current.rafId = null;
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'low-power',
    });
    if (!gl) {
      setWebglReady(false);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      setWebglReady(false);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setWebglReady(false);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      setWebglReady(false);
      return;
    }

    const vao = gl.createVertexArray();
    const buf = gl.createBuffer();
    if (!vao || !buf) {
      gl.deleteProgram(program);
      setWebglReady(false);
      return;
    }

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const loc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    glStateRef.current = {
      gl,
      program,
      vao,
      uSize: gl.getUniformLocation(program, 'u_size'),
      uPill: gl.getUniformLocation(program, 'u_pill'),
      uRadius: gl.getUniformLocation(program, 'u_radius'),
      uColor: gl.getUniformLocation(program, 'u_color'),
      uGooey: gl.getUniformLocation(program, 'u_gooey'),
      uCount: gl.getUniformLocation(program, 'u_count'),
      uDrops: gl.getUniformLocation(program, 'u_drops'),
    };
    setWebglReady(true);
    scheduleAnimation();

    return () => {
      if (animRef.current.rafId !== null) {
        cancelAnimationFrame(animRef.current.rafId);
        animRef.current.rafId = null;
      }
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      glStateRef.current = null;
    };
  }, [isLiteOrReduced, scheduleAnimation]);

  // Spawn droplets & animate pill whenever active index changes
  useLayoutEffect(() => {
    const container = containerRef.current;
    const btn = btnRefs.current[currentIndex];
    if (!container || !btn) return;

    const nextRect = measureButtonRect(btn, container);
    setFallbackRect(nextRect);

    const st = animRef.current;
    const prevRect = st.currentRect || st.targetRect;
    st.targetRect = nextRect;

    if (!prevRect || st.lastIndex === currentIndex) {
      st.fromRect = nextRect;
      st.currentRect = nextRect;
      st.startTime = performance.now();
      st.pendingFirstFrame = false;
      st.moveDuration = 1;
      st.drops = [];
      st.maxEndTime = 0;
      applyOverlayClip(nextRect);
      if (!isLiteOrReduced && glStateRef.current) {
        renderWebGLFrame(performance.now());
      }
      st.lastIndex = currentIndex;
      return;
    }

    st.lastIndex = currentIndex;
    st.fromRect = { ...prevRect };
    st.startTime = performance.now();
    st.pendingFirstFrame = true;
    st.moveDuration = Math.max(280, Math.min(440, animationTime * 0.72));

    if (isLiteOrReduced || !webglReady) {
      st.pendingFirstFrame = false;
      applyOverlayClip(nextRect);
      return;
    }

    const fromCx = prevRect.x + prevRect.w * 0.5;
    const fromCy = prevRect.y + prevRect.h * 0.5;
    const toCx = nextRect.x + nextRect.w * 0.5;
    const toCy = nextRect.y + nextRect.h * 0.5;
    const count = Math.max(0, Math.min(MAX_DROPS, particleCount));
    const drops: Droplet[] = [];
    let maxEnd = st.moveDuration;

    // 2 trailing neck blobs create a continuous gooey bridge along the travel path
    for (let b = 0; b < 2 && drops.length < MAX_DROPS; b++) {
      const bridgeDuration = st.moveDuration * (0.9 + b * 0.18);
      maxEnd = Math.max(maxEnd, bridgeDuration);
      drops.push({
        sx: fromCx,
        sy: fromCy,
        ex: toCx,
        ey: toCy,
        r: 13 - b * 3,
        delay: b * 32,
        duration: bridgeDuration,
        arcOffset: 0,
        phase: 0,
      });
    }

    for (let i = 0; i < count && drops.length < MAX_DROPS; i++) {
      const towardTarget = i % 2 === 0;
      const originX = towardTarget ? fromCx : toCx;
      const originY = towardTarget ? fromCy : toCy;
      const destX = towardTarget ? toCx : toCx + (Math.random() - 0.5) * spread * (isVertical ? 0.9 : 1.5);
      const destY = towardTarget ? toCy : toCy + (Math.random() - 0.5) * spread * (isVertical ? 1.5 : 0.9);
      const jitterX = (Math.random() - 0.5) * spread * (isVertical ? 0.75 : 1.25);
      const jitterY = (Math.random() - 0.5) * spread * (isVertical ? 1.25 : 0.75);
      const duration = Math.max(240, animationTime + (Math.random() - 0.5) * timeVariance);
      const delay = Math.random() * 65;
      maxEnd = Math.max(maxEnd, delay + duration);

      drops.push({
        sx: originX,
        sy: originY,
        ex: destX + jitterX,
        ey: destY + jitterY,
        r: 5 + Math.random() * 5.8,
        delay,
        duration,
        arcOffset: (Math.random() - 0.5) * spread * 0.6,
        phase: Math.random() * Math.PI * 2,
      });
    }

    st.drops = drops;
    st.maxEndTime = maxEnd;
    scheduleAnimation();
  }, [
    currentIndex,
    items.length,
    isVertical,
    particleCount,
    spread,
    animationTime,
    timeVariance,
    isLiteOrReduced,
    webglReady,
    applyOverlayClip,
    renderWebGLFrame,
    scheduleAnimation,
  ]);

  // Repaint cleanly on container resize or accent theme change
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const repaintCurrent = () => {
      const btn = btnRefs.current[currentIndex];
      if (!btn || !containerRef.current) return;
      const rect = measureButtonRect(btn, containerRef.current);
      setFallbackRect(rect);
      animRef.current.targetRect = rect;
      if (!animRef.current.rafId) {
        animRef.current.fromRect = rect;
        animRef.current.currentRect = rect;
        applyOverlayClip(rect);
        if (!isLiteOrReduced && glStateRef.current) {
          renderWebGLFrame(performance.now());
        }
      }
    };

    repaintCurrent();
    const ro = new ResizeObserver(repaintCurrent);
    ro.observe(container);
    return () => ro.disconnect();
  }, [currentIndex, resolvedAccent, resolvedOnAccent, isLiteOrReduced, applyOverlayClip, renderWebGLFrame]);

  const handleSelect = (idx: number, item: GooeyNavItem) => {
    if (!isControlled) {
      setInternalIndex(idx);
    }
    onChange?.(idx, item);
  };

  const renderListItems = (isOverlayLayer: boolean) => (
    <ul className={`gooey-nav__list ${className}`}>
      {items.map((item, idx) => {
        const isActive = idx === currentIndex;
        return (
          <li key={item.id || `${item.label}-${idx}`} className="gooey-nav__item">
            <button
              ref={
                isOverlayLayer
                  ? undefined
                  : (el) => {
                      btnRefs.current[idx] = el;
                    }
              }
              type="button"
              onClick={isOverlayLayer ? undefined : () => handleSelect(idx, item)}
              tabIndex={isOverlayLayer ? -1 : 0}
              title={isOverlayLayer ? undefined : item.label}
              aria-label={isOverlayLayer ? undefined : item.ariaLabel || item.label}
              aria-current={!isOverlayLayer && isActive ? 'page' : undefined}
              className={`gooey-nav__btn ${isActive ? 'gooey-nav__btn--active' : ''}`}
            >
              {hoverEffect && !isOverlayLayer && <span className="gooey-nav__hover-bg" aria-hidden="true" />}
              {item.icon && <span className="gooey-nav__icon">{item.icon}</span>}
              {!hideLabels && <span className="gooey-nav__label">{item.label}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );

  const showFallback = isLiteOrReduced || !webglReady;

  return (
    <div
      ref={containerRef}
      style={
        {
          '--gooey-accent': resolvedAccent,
          '--gooey-on': resolvedOnAccent,
        } as React.CSSProperties
      }
      className={[
        'gooey-nav',
        isVertical ? 'gooey-nav--vertical' : '',
        iconOnly ? 'gooey-nav--icon-only' : '',
        frame ? 'gooey-nav--framed' : 'gooey-nav--no-frame',
        theme === 'light' ? 'gooey-nav--light' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {!showFallback && (
        <canvas
          ref={canvasRef}
          className="gooey-nav__canvas"
          style={{
            top: -pad,
            left: -pad,
            width: `calc(100% + ${pad * 2}px)`,
            height: `calc(100% + ${pad * 2}px)`,
          }}
          aria-hidden="true"
        />
      )}

      {showFallback && (
        <span
          className="gooey-nav__fallback"
          style={{
            width: fallbackRect.w,
            height: fallbackRect.h,
            transform: `translate3d(${fallbackRect.x}px, ${fallbackRect.y}px, 0)`,
          }}
          aria-hidden="true"
        />
      )}

      {renderListItems(false)}

      <div ref={overlayRef} className="gooey-nav__overlay" aria-hidden="true">
        {renderListItems(true)}
      </div>
    </div>
  );
};

export default GooeyNav;
