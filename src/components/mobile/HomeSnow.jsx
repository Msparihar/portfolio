import { useEffect, useRef } from 'react';
import styles from './MobilePortfolio.module.css';

const snowEndsAt = Date.parse('2027-01-06T00:00:00+05:30');

function createFlakeShape() {
  const shape = new Path2D();
  for (let arm = 0; arm < 6; arm += 1) {
    const angle = arm * Math.PI / 3;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    shape.moveTo(0, 0);
    shape.lineTo(x, y);
    shape.moveTo(0.81 * x - 0.24 * y, 0.81 * y + 0.24 * x);
    shape.lineTo(0.57 * x, 0.57 * y);
    shape.lineTo(0.81 * x + 0.24 * y, 0.81 * y - 0.24 * x);
  }
  return shape;
}

export default function HomeSnow() {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (Date.now() >= snowEndsAt) return;

    const canvas = canvasRef.current;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const context = canvas.getContext('2d');
    if (!context) return;

    const shape = createFlakeShape();
    let frame;
    let width;
    let height;
    let previousTime;
    let flakes;

    function stop() {
      cancelAnimationFrame(frame);
      context.clearRect(0, 0, width || 0, height || 0);
      previousTime = undefined;
    }

    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const count = width < 768 ? 18 : 40;
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 4 + Math.random() * 6,
        speed: 0.65 + Math.random() * 0.95,
        wind: -0.3 + Math.random() * 0.8,
        opacity: 0.45 + Math.random() * 0.55,
        angle: Math.random() * Math.PI * 2,
        spin: -0.6 + Math.random() * 1.2,
      }));
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.lineCap = 'round';
    }

    function draw(time) {
      if (Date.now() >= snowEndsAt) {
        stop();
        return;
      }

      const elapsed = Math.min(time - (previousTime ?? time), 32) / 1000;
      previousTime = time;
      context.clearRect(0, 0, width, height);
      const center = width / 2;
      const quietZone = Math.min(370, width * 0.42);

      for (const flake of flakes) {
        flake.x += flake.wind * elapsed * 60;
        flake.y += flake.speed * elapsed * 60;
        flake.angle += flake.spin * elapsed;
        if (flake.x < -10) flake.x = width + 10;
        if (flake.x > width + 10) flake.x = -10;
        if (flake.y > height + 10) {
          flake.y = -10;
          flake.x = Math.random() * width;
        }

        context.save();
        context.translate(flake.x, flake.y);
        context.rotate(flake.angle);
        context.scale(flake.radius, flake.radius);
        context.globalAlpha = flake.opacity * (Math.abs(flake.x - center) < quietZone ? 0.17 : 0.75);
        context.strokeStyle = '#b7c1ea';
        context.lineWidth = 2 / flake.radius;
        context.stroke(shape);
        context.strokeStyle = '#fff';
        context.lineWidth = 0.8 / flake.radius;
        context.stroke(shape);
        context.restore();
      }
      frame = requestAnimationFrame(draw);
    }

    function syncAnimation() {
      stop();
      if (motion.matches || document.hidden || Date.now() >= snowEndsAt) return;
      resize();
      frame = requestAnimationFrame(draw);
    }

    function expire() {
      stop();
      motion.removeEventListener('change', syncAnimation);
      document.removeEventListener('visibilitychange', syncAnimation);
      window.removeEventListener('resize', syncAnimation);
    }

    syncAnimation();
    motion.addEventListener('change', syncAnimation);
    document.addEventListener('visibilitychange', syncAnimation);
    window.addEventListener('resize', syncAnimation);
    const timer = window.setTimeout(expire, snowEndsAt - Date.now());
    return () => {
      window.clearTimeout(timer);
      expire();
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.homeSnow} aria-hidden="true" />;
}
