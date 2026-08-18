import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

type Node = {
  x: number;
  y: number;
  vx: number;
  vy: number;
};

const LINK_DISTANCE = 165;
const POINTER_DISTANCE = 230;
const MAX_SPEED = 0.45;
const LINK_ALPHA = 0.5;
const POINTER_ALPHA = 0.85;

/**
 * Fondo decorativo: red de nodos en movimiento continuo que se conectan entre
 * si y reaccionan al movimiento del cursor (atraccion suave + enlaces hacia el
 * puntero). Es puramente ornamental, por eso queda oculto para lectores de
 * pantalla.
 */
export function NodeNetwork({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Con "reducir movimiento" activo no congelamos la red (se pidio que
    // siguiera en movimiento), pero la desplazamos mas despacio.
    const motionScale = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.4 : 1;

    let width = 0;
    let height = 0;
    let nodes: Node[] = [];
    let color = 'rgb(17, 17, 17)';
    let frame = 0;
    let raf = 0;

    const pointer = { x: 0, y: 0, active: false };

    const spawn = (): Node => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 2 * MAX_SPEED,
      vy: (Math.random() - 0.5) * 2 * MAX_SPEED,
    });

    const readColor = () => {
      const computed = getComputedStyle(canvas).color;
      if (computed) color = computed;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target = Math.round(Math.min(150, Math.max(40, (width * height) / 9000)));
      if (nodes.length > target) nodes.length = target;
      while (nodes.length < target) nodes.push(spawn());
      for (const node of nodes) {
        node.x = Math.min(Math.max(node.x, 0), width);
        node.y = Math.min(Math.max(node.y, 0), height);
      }
    };

    const step = () => {
      for (const node of nodes) {
        if (pointer.active) {
          const dx = pointer.x - node.x;
          const dy = pointer.y - node.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < POINTER_DISTANCE) {
            const pull = (1 - dist / POINTER_DISTANCE) * 0.045;
            node.vx += (dx / dist) * pull;
            node.vy += (dy / dist) * pull;
          }
        }

        node.vx *= 0.995;
        node.vy *= 0.995;

        const speed = Math.hypot(node.vx, node.vy);
        if (speed > MAX_SPEED * 2.2) {
          const scale = (MAX_SPEED * 2.2) / speed;
          node.vx *= scale;
          node.vy *= scale;
        } else if (speed < MAX_SPEED * 0.6) {
          // empuje minimo: evita que los nodos se queden quietos
          const angle = Math.random() * Math.PI * 2;
          node.vx += Math.cos(angle) * 0.06;
          node.vy += Math.sin(angle) * 0.06;
        }

        node.x += node.vx * motionScale;
        node.y += node.vy * motionScale;

        if (node.x < 0) {
          node.x = 0;
          node.vx = Math.abs(node.vx);
        } else if (node.x > width) {
          node.x = width;
          node.vx = -Math.abs(node.vx);
        }
        if (node.y < 0) {
          node.y = 0;
          node.vy = Math.abs(node.vy);
        } else if (node.y > height) {
          node.y = height;
          node.vy = -Math.abs(node.vy);
        }
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 1.2;

      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist > LINK_DISTANCE) continue;
          ctx.globalAlpha = (1 - dist / LINK_DISTANCE) * LINK_ALPHA;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      if (pointer.active) {
        for (const node of nodes) {
          const dist = Math.hypot(pointer.x - node.x, pointer.y - node.y);
          if (dist > POINTER_DISTANCE) continue;
          ctx.globalAlpha = (1 - dist / POINTER_DISTANCE) * POINTER_ALPHA;
          ctx.beginPath();
          ctx.moveTo(pointer.x, pointer.y);
          ctx.lineTo(node.x, node.y);
          ctx.stroke();
        }
      }

      for (const node of nodes) {
        const dist = pointer.active
          ? Math.hypot(pointer.x - node.x, pointer.y - node.y)
          : Number.POSITIVE_INFINITY;
        const near = dist < POINTER_DISTANCE ? 1 - dist / POINTER_DISTANCE : 0;
        ctx.globalAlpha = 0.55 + near * 0.45;
        ctx.beginPath();
        ctx.arc(node.x, node.y, 1.8 + near * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    };

    const loop = () => {
      frame += 1;
      if (frame % 60 === 0) readColor();
      step();
      draw();
      raf = requestAnimationFrame(loop);
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.active =
        pointer.x >= 0 && pointer.x <= rect.width && pointer.y >= 0 && pointer.y <= rect.height;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    readColor();
    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('blur', onPointerLeave);

    // El bucle corre siempre. Redibujar en cada frame tambien evita que el
    // canvas quede en blanco cuando un resize reasigna canvas.width y borra
    // el bitmap.
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 size-full text-foreground', className)}
    />
  );
}
