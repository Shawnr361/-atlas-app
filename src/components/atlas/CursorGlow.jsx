import React, { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

export default function CursorGlow() {
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const ringX = useSpring(x, { stiffness: 300, damping: 30 });
  const ringY = useSpring(y, { stiffness: 300, damping: 30 });
  const dotX = useSpring(x, { stiffness: 800, damping: 40 });
  const dotY = useSpring(y, { stiffness: 800, damping: 40 });
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    // Hide on touch / mobile devices
    if (window.matchMedia('(hover: none)').matches) {
      setHidden(true);
      return;
    }
    const move = (e) => {
      x.set(e.clientX);
      y.set(e.clientY);
    };
    const down = () => document.documentElement.classList.add('cursor-press');
    const up = () => document.documentElement.classList.remove('cursor-press');
    window.addEventListener('mousemove', move);
    window.addEventListener('mousedown', down);
    window.addEventListener('mouseup', up);
    return () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mousedown', down);
      window.removeEventListener('mouseup', up);
    };
  }, [x, y]);

  if (hidden) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-[9999] cursor-none-wrap">
      <motion.div
        className="cursor-ring"
        style={{ x: ringX, y: ringY }}
      />
      <motion.div
        className="cursor-dot"
        style={{ x: dotX, y: dotY }}
      />
    </div>
  );
}