'use client';

import dynamic from 'next/dynamic';
import { GHIBLI_SCENES } from '@/config/worlds';
import { usePrefsStore } from '@/store/prefsStore';

const WorldBackdropCanvas = dynamic(() => import('@/components/effects/WorldBackdropCanvas'), { ssr: false });

export default function DuskBackdrop({
  wallpaperSrc,
  style,
}) {
  const ghibliSceneIndex = usePrefsStore((s) => s.ghibliSceneIndex);
  const src = wallpaperSrc || GHIBLI_SCENES[(ghibliSceneIndex ?? 0) % GHIBLI_SCENES.length].src;

  return (
    <div
      style={{ position: 'absolute', inset: 0, overflow: 'hidden', zIndex: 0, ...style }}
      aria-hidden="true"
    >
      <WorldBackdropCanvas wallpaperSrc={src} worldId="ghibli" enabled zIndex={0} />

      {/* subtle dusk readability veil so the live sky, clouds, and birds stay crisp */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          background: `linear-gradient(180deg,
            rgba(13, 26, 40, 0.42) 0%,
            rgba(22, 40, 38, 0.28) 42%,
            rgba(54, 48, 28, 0.24) 72%,
            rgba(10, 20, 12, 0.74) 100%)`,
        }}
      />

      {/* horizon-bloom: radial warm glow */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          background: 'radial-gradient(ellipse 100% 55% at 50% 72%, rgba(255,220,140,0.18) 0%, transparent 70%)',
        }}
      />
    </div>
  );
}
