import React, { useEffect, useRef } from 'react';

export default function ParticleBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationId;
    let particles = [];
    const mouse = { x: -1000, y: -1000, active: false };

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Kept sparse and faint so they sit behind the content instead of competing with it.
    const count = window.innerWidth < 768 ? 22 : 45;
    for (let i = 0; i < count; i++) {
      const z = Math.random();
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        size: z * 2.5 + 0.5,
        opacity: z * 0.35 + 0.08,
        z,
      });
    }

    const handleMouse = (e) => {
      const x = e.clientX !== undefined ? e.clientX : (e.touches && e.touches[0]?.clientX);
      const y = e.clientY !== undefined ? e.clientY : (e.touches && e.touches[0]?.clientY);
      if (x === undefined || y === undefined) return;
      mouse.x = x;
      mouse.y = y;
      mouse.active = true;
    };
    const handleLeave = () => { mouse.active = false; mouse.x = -1000; mouse.y = -1000; };

    window.addEventListener('mousemove', handleMouse);
    window.addEventListener('touchmove', handleMouse);
    window.addEventListener('touchend', handleLeave);
    window.addEventListener('mouseout', handleLeave);

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach((p, i) => {
        // Mouse interaction - repel particles near cursor
        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 160) {
            const force = (160 - dist) / 160;
            p.vx += (dx / dist) * force * 0.4 * (p.z + 0.3);
            p.vy += (dy / dist) * force * 0.4 * (p.z + 0.3);
          }
        }

        p.vx *= 0.98;
        p.vy *= 0.98;
        p.x += p.vx;
        p.y += p.vy;

        // Wrap
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        // Draw particle with depth-based color
        const hue = 190 + p.z * 60;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${hue}, 90%, 60%, ${p.opacity})`;
        ctx.fill();

        // Connect to nearby
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const ddx = p.x - p2.x;
          const ddy = p.y - p2.y;
          const d = Math.sqrt(ddx * ddx + ddy * ddy);
          if (d < 110) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = `hsla(${hue}, 90%, 55%, ${0.07 * (1 - d / 110) * Math.min(p.z, p2.z) + 0.02})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      });

      animationId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouse);
      window.removeEventListener('touchmove', handleMouse);
      window.removeEventListener('touchend', handleLeave);
      window.removeEventListener('mouseout', handleLeave);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none z-0"
        style={{ opacity: 0.7 }}
      />
      {/* Radial vignette + grid overlay */}
      <div className="fixed inset-0 pointer-events-none z-0 jarvis-grid" />
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{ background: 'radial-gradient(ellipse at center, transparent 30%, rgba(230,25,6%,0.4) 100%)' }}
      />
    </>
  );
}