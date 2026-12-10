'use client';

/**
 * Pure CSS diagonal glass sheen for the Ghibli Conservatory FileManager mode.
 * Replaces a dedicated WebGL context so GPU resources stay focused on the main world backdrop.
 */
export default function GlassShimmerOverlay() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 10,
        overflow: 'hidden',
        borderRadius: 'inherit',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: '-40%',
          background:
            'linear-gradient(120deg, transparent 36%, rgba(255, 250, 232, 0.14) 48%, rgba(255, 255, 255, 0.22) 50%, rgba(255, 250, 232, 0.10) 52%, transparent 64%)',
          mixBlendMode: 'screen',
          animation: 'sg-glass-sheen 9s ease-in-out infinite',
        }}
      />
      <style jsx>{`
        @keyframes sg-glass-sheen {
          0%   { transform: translateX(-35%) translateY(-10%); opacity: 0.35; }
          50%  { transform: translateX(35%) translateY(10%); opacity: 0.75; }
          100% { transform: translateX(-35%) translateY(-10%); opacity: 0.35; }
        }
      `}</style>
    </div>
  );
}
