'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import MascotSpeech, { pickLine } from './MascotSpeech';
import { WORLD_STORAGE_KEY } from '@/config/worlds';
import { usePrefsStore } from '@/store/prefsStore';

const AUTO_ANIM_MIN = 22000;
const AUTO_ANIM_MAX = 38000;
const BUBBLE_MIN = 45000;
const BUBBLE_MAX = 90000;
const BUBBLE_SHOW_MS = 4000;

const rand = (min, max) => min + Math.random() * (max - min);

function readWorldId() {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem(WORLD_STORAGE_KEY) || null;
}

export default function Mascot({ idle, poses, animations = [], alt, size = 120 }) {
  const mascotSoundEnabled = usePrefsStore((s) => s.mascotSoundEnabled);
  const reduced = useReducedMotion();

  const [activeAnim, setActiveAnim] = useState(null); // { anim, frame }
  const [bubbleText, setBubbleText] = useState(null);
  const [hovered, setHovered] = useState(false);

  const animTimerRef = useRef(null);
  const autoTimerRef = useRef(null);
  const bubbleTimerRef = useRef(null);
  const bubbleHideRef = useRef(null);
  const audioRef = useRef(null);
  const nextIndexRef = useRef(0);
  const playingRef = useRef(false);
  const lastClickRef = useRef(0);

  const restingSrc = idle || poses?.idle || null;
  const hasAnimations = Array.isArray(animations) && animations.length > 0;
  const animKey = animations.map((a) => a.id).join('|');

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch { /* ignore */ }
      audioRef.current = null;
    }
  }, []);

  const stopAnim = useCallback(() => {
    if (animTimerRef.current !== null) {
      window.clearInterval(animTimerRef.current);
      animTimerRef.current = null;
    }
    playingRef.current = false;
    setActiveAnim(null);
  }, []);

  // Preload active character's sprite strips lazily when the character changes
  useEffect(() => {
    stopAnim();
    stopAudio();
    nextIndexRef.current = 0;
    if (!hasAnimations) return undefined;

    const preloads = animations.map((a) => {
      const img = new window.Image();
      img.decoding = 'async';
      img.src = a.strip;
      return img;
    });
    return () => {
      preloads.length = 0;
    };
  }, [animKey, hasAnimations, stopAnim, stopAudio]); // eslint-disable-line react-hooks/exhaustive-deps

  const showBubble = useCallback((wId = null) => {
    const line = pickLine(wId ?? readWorldId());
    setBubbleText(line);
    if (bubbleHideRef.current) window.clearTimeout(bubbleHideRef.current);
    bubbleHideRef.current = window.setTimeout(() => setBubbleText(null), BUBBLE_SHOW_MS);
  }, []);

  const playAnimation = useCallback(
    (withSound = false) => {
      if (!hasAnimations || reduced || document.hidden) return;
      stopAnim();
      stopAudio();

      const idx = nextIndexRef.current % animations.length;
      nextIndexRef.current = (idx + 1) % animations.length;
      const anim = animations[idx];
      const totalFrames = anim.frames || 9;
      const frameMs = Math.round(1000 / (anim.fps || 5));

      playingRef.current = true;
      let frame = 0;
      setActiveAnim({ anim, frame: 0 });

      if (withSound && mascotSoundEnabled && anim.audio) {
        try {
          const el = new Audio(anim.audio);
          el.volume = 0.5;
          audioRef.current = el;
          el.play().catch(() => {});
        } catch { /* audio blocked or unavailable */ }
      }

      animTimerRef.current = window.setInterval(() => {
        frame += 1;
        if (frame >= totalFrames) {
          stopAnim();
        } else {
          setActiveAnim({ anim, frame });
        }
      }, frameMs);
    },
    [animations, hasAnimations, mascotSoundEnabled, reduced, stopAnim, stopAudio]
  );

  // Silent periodic auto-idle animation + speech bubble loop
  useEffect(() => {
    if (reduced) return undefined;

    const scheduleAutoAnim = () => {
      autoTimerRef.current = window.setTimeout(() => {
        if (!playingRef.current && !document.hidden) {
          playAnimation(false);
        }
        scheduleAutoAnim();
      }, rand(AUTO_ANIM_MIN, AUTO_ANIM_MAX));
    };

    const scheduleBubble = () => {
      bubbleTimerRef.current = window.setTimeout(() => {
        if (!document.hidden) showBubble(null);
        scheduleBubble();
      }, rand(BUBBLE_MIN, BUBBLE_MAX));
    };

    if (hasAnimations) scheduleAutoAnim();
    scheduleBubble();

    const onExternalTrigger = () => {
      playAnimation(false);
      showBubble(null);
    };
    const onVisibility = () => {
      if (document.hidden) {
        stopAnim();
        stopAudio();
      }
    };

    window.addEventListener('mascot-clicked', onExternalTrigger);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (bubbleHideRef.current) window.clearTimeout(bubbleHideRef.current);
      stopAnim();
      stopAudio();
      window.removeEventListener('mascot-clicked', onExternalTrigger);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [hasAnimations, playAnimation, reduced, showBubble, stopAnim, stopAudio]);

  if (!restingSrc) return null;

  const handleClick = (e) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastClickRef.current < 400) return;
    lastClickRef.current = now;
    playAnimation(true);
    showBubble(null);
  };

  const framesCount = activeAnim?.anim?.frames || 9;
  const posPercent = activeAnim && framesCount > 1
    ? (activeAnim.frame / (framesCount - 1)) * 100
    : 0;

  return (
    <div
      style={{
        position: 'fixed',
        right: 'calc(var(--dt-iconstrip-width, 64px) + 16px)',
        bottom: 16,
        width: size,
        height: size,
        zIndex: 50,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <MascotSpeech text={bubbleText} size={size} />

      {hovered && !bubbleText && alt && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: size + 8,
            right: 0,
            background: 'var(--dt-bubble-bg, rgba(15,15,15,0.82))',
            color: 'var(--dt-bubble-fg, #f0ece4)',
            border: '1px solid var(--dt-bubble-border, rgba(255,255,255,0.10))',
            borderRadius: 6,
            padding: '4px 9px',
            fontSize: 11,
            fontFamily: 'var(--dt-font-body, sans-serif)',
            letterSpacing: '0.03em',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
          }}
        >
          {alt} · click
        </div>
      )}

      <button
        type="button"
        aria-label={alt ? `${alt} — click to animate` : 'Animated mascot — click to interact'}
        onClick={handleClick}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          background: 'transparent',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          filter: 'var(--dt-mascot-shadow, drop-shadow(0 6px 12px rgba(0,0,0,0.35)))',
          transform: hovered && !reduced ? 'scale(1.04)' : 'scale(1)',
          transition: 'transform 160ms ease',
        }}
      >
        {activeAnim ? (
          <div
            aria-hidden="true"
            style={{
              width: '100%',
              height: '100%',
              backgroundImage: `url(${activeAnim.anim.strip})`,
              backgroundRepeat: 'no-repeat',
              backgroundSize: `${framesCount * 100}% 100%`,
              backgroundPosition: `${posPercent}% 0%`,
              pointerEvents: 'none',
            }}
          />
        ) : (
          <img
            src={restingSrc}
            alt=""
            width={size}
            height={size}
            draggable={false}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block',
              pointerEvents: 'none',
            }}
          />
        )}
      </button>
    </div>
  );
}
