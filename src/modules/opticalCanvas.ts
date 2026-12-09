/**
 * Optical Light-Field Canvas for the Hero Stage.
 * Renders subtle porcelain-inspired optical wave contours and prism light nodes
 * that bend gracefully toward the pointer, evoking precision 3D optical scanning.
 */
export function initOpticalCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const pointer = {
    x: 0.68,
    y: 0.52,
    targetX: 0.68,
    targetY: 0.52,
    active: false,
  };

  interface LightNode {
    bx: number;
    by: number;
    radius: number;
    phase: number;
    speed: number;
  }

  const nodes: LightNode[] = Array.from({ length: 22 }, (_, i) => ({
    bx: 0.32 + ((i * 37) % 66) / 100,
    by: 0.14 + ((i * 53) % 74) / 100,
    radius: 1.4 + (i % 3) * 0.7,
    phase: i * 0.75,
    speed: 0.35 + (i % 4) * 0.12,
  }));

  function resize(): void {
    const rect = canvas.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reducedMotion) {
      draw(0);
    }
  }

  function draw(timeMs: number): void {
    const t = timeMs * 0.001;
    ctx!.clearRect(0, 0, width, height);

    // Smooth pointer lerp
    pointer.x += (pointer.targetX - pointer.x) * 0.07;
    pointer.y += (pointer.targetY - pointer.y) * 0.07;

    const px = pointer.x * width;
    const py = pointer.y * height;

    // 1. Soft optical prism caustic glow following pointer
    const glow = ctx!.createRadialGradient(px, py, 10, px, py, Math.max(width * 0.28, 220));
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
    glow.addColorStop(0.45, 'rgba(2, 132, 199, 0.06)');
    glow.addColorStop(1, 'rgba(2, 132, 199, 0)');
    ctx!.fillStyle = glow;
    ctx!.fillRect(0, 0, width, height);

    // 2. Optical contour ribbons (evoking 3D dental arch scan lines)
    const ribbonCount = 6;
    const stepX = Math.max(16, Math.floor(width / 56));

    for (let r = 0; r < ribbonCount; r++) {
      const baseY = height * (0.28 + r * 0.115);
      ctx!.beginPath();

      for (let x = 0; x <= width + stepX; x += stepX) {
        const nx = x / Math.max(width, 1);
        const wave =
          Math.sin(nx * 4.4 + t * (0.55 + r * 0.06) + r * 0.85) * 16 +
          Math.cos(nx * 2.2 - t * 0.35 + r) * 10;

        // Cursor refraction bend
        const dx = x - px;
        const dy = baseY + wave - py;
        const dist = Math.hypot(dx, dy);
        const influence = Math.max(0, 1 - dist / 260);
        const bend = influence * influence * (dy > 0 ? 28 : -28);

        const y = baseY + wave + bend;
        if (x === 0) {
          ctx!.moveTo(x, y);
        } else {
          ctx!.lineTo(x, y);
        }
      }

      const alpha = 0.06 + (r % 2 === 0 ? 0.05 : 0.02);
      ctx!.strokeStyle = r % 2 === 0
        ? `rgba(2, 132, 199, ${alpha})`
        : `rgba(12, 23, 36, ${alpha * 0.7})`;
      ctx!.lineWidth = r === 2 ? 1.25 : 0.9;
      ctx!.stroke();
    }

    // 3. Delicate floating optical focal points that connect softly near pointer
    const renderedNodes = nodes.map((n) => {
      const nx = n.bx * width + Math.sin(t * n.speed + n.phase) * 18;
      const ny = n.by * height + Math.cos(t * n.speed * 0.85 + n.phase) * 14;
      const dx = px - nx;
      const dy = py - ny;
      const dist = Math.hypot(dx, dy);
      const pull = dist < 210 ? (1 - dist / 210) * 14 : 0;
      return {
        x: nx + (dist > 0 ? (dx / dist) * pull : 0),
        y: ny + (dist > 0 ? (dy / dist) * pull : 0),
        r: n.radius,
        dist,
      };
    });

    for (const pt of renderedNodes) {
      const near = Math.max(0, 1 - pt.dist / 240);
      if (near > 0.05) {
        ctx!.beginPath();
        ctx!.moveTo(pt.x, pt.y);
        ctx!.lineTo(px, py);
        ctx!.strokeStyle = `rgba(2, 132, 199, ${near * 0.16})`;
        ctx!.lineWidth = 0.8;
        ctx!.stroke();
      }

      ctx!.beginPath();
      ctx!.arc(pt.x, pt.y, pt.r + near * 1.4, 0, Math.PI * 2);
      ctx!.fillStyle = `rgba(2, 132, 199, ${0.18 + near * 0.42})`;
      ctx!.fill();
    }
  }

  let rafId = 0;
  let visible = true;

  function loop(now: number): void {
    if (!visible) return;
    draw(now);
    rafId = requestAnimationFrame(loop);
  }

  const heroSection = canvas.closest('section');
  if (heroSection) {
    heroSection.addEventListener(
      'pointermove',
      (e: PointerEvent) => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        pointer.targetX = (e.clientX - rect.left) / rect.width;
        pointer.targetY = (e.clientY - rect.top) / rect.height;
        pointer.active = true;
      },
      { passive: true },
    );

    heroSection.addEventListener(
      'pointerleave',
      () => {
        pointer.targetX = 0.68;
        pointer.targetY = 0.52;
        pointer.active = false;
      },
      { passive: true },
    );

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible && !reducedMotion) {
          cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(loop);
        } else {
          cancelAnimationFrame(rafId);
        }
      },
      { threshold: 0.01 },
    );
    observer.observe(heroSection);
  }

  window.addEventListener('resize', resize, { passive: true });
  resize();

  if (!reducedMotion) {
    rafId = requestAnimationFrame(loop);
  }
}
