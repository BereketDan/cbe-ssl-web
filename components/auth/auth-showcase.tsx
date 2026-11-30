'use client';

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { RiArrowUpCircleLine, RiGroupLine, RiRefund2Line } from '@remixicon/react';
import { cn } from '@/lib/cn';

/* The decorative right half of every sign-in screen: a grey panel inset
   5px, three metric cards (the two behind are blurred) and, behind them, a
   live dot field drawn with three.js. Moving the mouse pushes the dots
   aside and lights them CBE purple; clicking sends a ripple; the cards tilt
   and drift at different depths. With "reduce motion" on, or no WebGL, the
   original static grid shows instead. Card numbers are Figma positions on
   the 826×897 panel or the 298×203 front card. */

/* [left, top, width, height, colour] in Figma layer order: later bars sit on top */
const BARS: [number, number, number, number, string][] = [
  [24, 163, 7, 18, '#A02AA5'], [24, 153, 7, 27, '#9F2AA5'],
  [39, 149, 8, 31, '#9F2AA5'], [39, 141, 8, 39, '#9F2AA5'],
  [54, 163, 8, 18, '#A02AA5'], [54, 153, 8, 27, '#9F2AA5'],
  [146, 163, 7, 18, '#D9D9D9'], [146, 150, 7, 30, '#D9D9D9'],
  [100, 163, 8, 18, '#D9D9D9'], [100, 150, 8, 30, '#D9D9D9'],
  [70, 166, 7, 14, '#A02AA5'], [70, 161, 7, 20, '#E3C0E4'],
  [160, 171, 8, 9, '#D9D9D9'], [160, 164, 8, 16, '#D9D9D9'],
  [115, 171, 8, 9, '#D9D9D9'], [115, 164, 8, 16, '#D9D9D9'],
  [84, 171, 8, 9, '#D9D9D9'], [84, 164, 8, 16, '#D9D9D9'],
  [176, 171, 8, 9, '#D9D9D9'], [176, 164, 8, 16, '#D9D9D9'],
  [130, 171, 8, 9, '#D9D9D9'], [130, 164, 8, 16, '#D9D9D9'],
];

/* how far each card drifts with the mouse (px at the panel edge) */
const DEPTH = { back: 10, middle: 16, front: 28 };
const SPACING = 22;

const VERTEX = /* glsl */ `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uHover;
  uniform vec2 uRipple;
  uniform float uRippleAge;
  uniform float uPixelRatio;
  varying float vGlow;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    vec2 away = p.xy - uMouse;
    float d = length(away);
    float near = smoothstep(190.0, 0.0, d) * uHover;
    p.xy += (d > 0.001 ? away / d : vec2(0.0)) * near * 22.0;

    /* a ring that grows from the last click and fades */
    float rd = length(p.xy - uRipple);
    float ring = exp(-pow((rd - uRippleAge * 520.0) / 36.0, 2.0)) * max(0.0, 1.0 - uRippleAge);
    p.xy += (rd > 0.001 ? (p.xy - uRipple) / rd : vec2(0.0)) * ring * 14.0;

    float wave = sin(p.x * 0.018 + uTime * 0.9) * cos(p.y * 0.022 + uTime * 0.7);
    vGlow = clamp(near + ring * 0.8, 0.0, 1.0);
    vAlpha = 0.45 + 0.2 * wave + 0.35 * vGlow;
    gl_PointSize = (2.2 + 0.5 * wave + 3.2 * vGlow) * uPixelRatio;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  varying float vGlow;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c);
    if (r > 0.5) discard;
    vec3 grey = vec3(0.78, 0.78, 0.81);
    vec3 purple = vec3(0.624, 0.165, 0.647);
    gl_FragColor = vec4(mix(grey, purple, vGlow), vAlpha * smoothstep(0.5, 0.35, r));
  }
`;

function MetricCard({
  label,
  value,
  icon: Icon,
  className,
}: {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string }>;
  className?: string;
}) {
  return (
    <div className={cn('absolute h-[203px] w-[298px] origin-top-left rounded-[20.7px] border border-white bg-white', className)}>
      <div className="absolute left-[10px] top-[10px] h-[100px] w-[275px] overflow-hidden rounded-[10.3px] border border-[#E0E0E0]">
        <div className="absolute inset-0 bg-[repeating-linear-gradient(135deg,#E4E4E4_0_1px,transparent_1px_6.6px)] opacity-40" />
        <span className="absolute left-4 top-3.5 size-2 rounded-full bg-[#9F2AA5]" />
        <span className="absolute left-[31px] top-[10px] text-[12.2px] leading-[15px] text-[#777777]">{label}</span>
        <Icon className="absolute left-[244px] top-[9px] size-[17px] text-[#181818]" />
        <span className="absolute left-4 top-[50px] text-[30px] font-medium leading-[34px] text-[#292929]">{value}</span>
      </div>
      {BARS.map(([left, top, width, height, background], i) => (
        <span key={i} className="absolute" style={{ left, top, width, height, background }} />
      ))}
      <span className="absolute left-[240px] top-[166px] text-[13.2px] font-medium leading-4 text-state-success">+97%</span>
    </div>
  );
}

/* a card that drifts (and the front one tilts) with the mouse, via CSS
   variables the animation loop writes on the panel */
function Layer({ depth, tilt = false, children }: { depth: number; tilt?: boolean; children: ReactNode }) {
  return (
    <div
      className="absolute inset-0 will-change-transform"
      style={{
        transform: `translate3d(calc(var(--mx, 0) * ${depth}px), calc(var(--my, 0) * ${depth}px), 0)${
          tilt ? ' rotateY(calc(var(--mx, 0) * 7deg)) rotateX(calc(var(--my, 0) * -7deg))' : ''
        }`,
        transformOrigin: '432px 438px',
      }}
    >
      {children}
    </div>
  );
}

export function AuthShowcase({ className }: { className?: string }) {
  const panel = useRef<HTMLDivElement>(null);
  const canvasHost = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = panel.current;
    const host = canvasHost.current;
    if (!el || !host) return;
    if (!window.matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)').matches) return;

    let disposed = false;
    let cleanup = () => {};

    /* three.js is loaded only here, so other pages don't carry it */
    import('three').then((THREE) => {
      if (disposed) return;

      let renderer: import('three').WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      } catch {
        return; /* no WebGL: keep the static grid */
      }
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(ratio);
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
      const uniforms = {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(9999, 9999) },
        uHover: { value: 0 },
        uRipple: { value: new THREE.Vector2(9999, 9999) },
        uRippleAge: { value: 2 },
        uPixelRatio: { value: ratio },
      };
      const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false });
      let points: import('three').Points | null = null;

      /* one dot every SPACING px, in panel pixels with the centre at 0,0 */
      const layout = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
        camera.updateProjectionMatrix();
        const cols = Math.ceil(w / SPACING) + 2;
        const rows = Math.ceil(h / SPACING) + 2;
        const pos = new Float32Array(cols * rows * 3);
        let i = 0;
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++) {
            pos[i++] = (c - (cols - 1) / 2) * SPACING;
            pos[i++] = (r - (rows - 1) / 2) * SPACING;
            pos[i++] = 0;
          }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        if (points) {
          points.geometry.dispose();
          points.geometry = geometry;
        } else {
          points = new THREE.Points(geometry, material);
          scene.add(points);
        }
      };
      const resize = new ResizeObserver(layout);
      resize.observe(el);
      layout();

      /* mouse position: -1..1 for the cards, panel pixels for the dots */
      const target = { x: 0, y: 0, hover: 0 };
      const eased = { x: 0, y: 0 };
      const toPanel = (e: PointerEvent) => {
        const b = el.getBoundingClientRect();
        return { x: e.clientX - b.left - b.width / 2, y: b.height / 2 - (e.clientY - b.top), w: b.width, h: b.height };
      };
      const onMove = (e: PointerEvent) => {
        const p = toPanel(e);
        uniforms.uMouse.value.set(p.x, p.y);
        target.x = p.x / (p.w / 2);
        target.y = -p.y / (p.h / 2);
        target.hover = 1;
      };
      const onLeave = () => {
        target.x = 0;
        target.y = 0;
        target.hover = 0;
      };
      const onDown = (e: PointerEvent) => {
        const p = toPanel(e);
        uniforms.uRipple.value.set(p.x, p.y);
        uniforms.uRippleAge.value = 0;
      };
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerleave', onLeave);
      el.addEventListener('pointerdown', onDown);

      const clock = new THREE.Clock();
      let frame = 0;
      const tick = () => {
        frame = requestAnimationFrame(tick);
        const dt = Math.min(clock.getDelta(), 0.05);
        uniforms.uTime.value += dt;
        uniforms.uHover.value += (target.hover - uniforms.uHover.value) * Math.min(1, dt * 6);
        uniforms.uRippleAge.value = Math.min(2, uniforms.uRippleAge.value + dt * 0.9);
        eased.x += (target.x - eased.x) * Math.min(1, dt * 5);
        eased.y += (target.y - eased.y) * Math.min(1, dt * 5);
        el.style.setProperty('--mx', eased.x.toFixed(4));
        el.style.setProperty('--my', eased.y.toFixed(4));
        renderer.render(scene, camera);
      };
      cleanup = () => {
        cancelAnimationFrame(frame);
        resize.disconnect();
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerleave', onLeave);
        el.removeEventListener('pointerdown', onDown);
        points?.geometry.dispose();
        material.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
      tick();
      setLive(true);
    }).catch(() => {
      // A failed animation chunk or renderer should leave the form and static grid usable.
      if (!disposed) cleanup();
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <div ref={panel} aria-hidden className={cn('relative my-[5px] mr-[5px] flex-1 overflow-hidden rounded-2xl bg-bg-weak-50 [perspective:1200px]', className)}>
      <div
        ref={canvasHost}
        className={cn(
          'absolute inset-0 transition-opacity duration-700 [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_78%)]',
          live ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div className="absolute left-1/2 top-1/2 h-[897px] w-[826px] -translate-x-1/2 -translate-y-1/2 [transform-style:preserve-3d]">
        <div
          className={cn(
            'absolute left-[5px] top-[292px] h-[318px] w-[824px] bg-[linear-gradient(#EBEBEB_1px,transparent_1px),linear-gradient(90deg,#EBEBEB_1px,transparent_1px)] bg-[size:32px_32px] transition-opacity duration-700 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]',
            live && 'opacity-0',
          )}
        />
        <Layer depth={DEPTH.back}>
          <MetricCard label="Pending approvals" value="5" icon={RiArrowUpCircleLine} className="left-[444px] top-[468px] scale-[0.758] blur-[2px]" />
        </Layer>
        <Layer depth={DEPTH.middle}>
          <MetricCard label="Payroll this month" value="KES 18.4M" icon={RiRefund2Line} className="left-[178px] top-[307px] scale-[0.758] blur-[2px]" />
        </Layer>
        <Layer depth={DEPTH.front} tilt>
          <MetricCard
            label="Total employees"
            value="1,065"
            icon={RiGroupLine}
            className="left-[283px] top-[337px] shadow-[0_24px_48px_-24px_rgba(159,42,165,0.25)]"
          />
        </Layer>
      </div>
    </div>
  );
}
