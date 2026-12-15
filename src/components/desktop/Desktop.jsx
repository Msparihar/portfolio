'use client';

import { useEffect, useState, useCallback, useRef, lazy, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useWindowStore } from '@/store/windowStore';
import WindowManager from './WindowManager';
import MenuBar from './MenuBar';
import IconStrip from './IconStrip';
import ContextMenu from './ContextMenu';
import { WORLD_STORAGE_KEY, WORLDS, GHIBLI_SCENES, applyWorld, normalizeWallpaper } from '@/config/worlds';
import { isWorldId } from '@/config/worldContent';
import WorldSwitcherPopup from './WorldSwitcherPopup';
import TintOverlay from './TintOverlay';
import Mascot from './Mascot';
import WorldHead from '@/components/WorldHead';
import { useSeasonStore } from '@/store/seasonStore';
import { usePrefsStore } from '@/store/prefsStore';
import { TooltipProvider } from '@/components/ui/Tooltip';
import GhibliDock from './GhibliDock';
import StickyNote from './StickyNote';

// Lazy-loaded — easter egg and live 3D backdrops, not critical SSR path.
const KitsuneMode = lazy(() => import('@/lib/kitsune-mode/KitsuneMode'));
const WorldBackdropCanvas = dynamic(() => import('@/components/effects/WorldBackdropCanvas'), { ssr: false });
const GhibliIslandScene = dynamic(() => import('@/app/lab/3d/Scene'), { ssr: false });

/**
 * Subtle moon at the top-right of the desktop, visible only in the Ghibli world.
 * Three clicks within 5 seconds trigger the "moon listens" easter egg: shows a
 * toast (via onTrigger), waves the mascot, and flashes the brand swatch.
 * Reduced-motion users still get the egg — only ambient CSS animation is gated.
 */
function GhibliMoon({ onTrigger }) {
  const clicksRef = useRef([]);
  const handleClick = () => {
    const now = Date.now();
    const recent = [...clicksRef.current, now].filter((t) => now - t <= 5000);
    clicksRef.current = recent;
    if (recent.length >= 3) {
      clicksRef.current = [];
      onTrigger();
    }
  };
  return (
    <button
      type="button"
      aria-label="Moon"
      onClick={handleClick}
      style={{
        position: 'fixed',
        top: 'calc(var(--dt-menubar-height, 36px) + 12px)',
        right: 'calc(var(--dt-iconstrip-width, 64px) + 16px)',
        width: 32,
        height: 32,
        borderRadius: '50%',
        background: '#fdf6e3',
        opacity: 0.4,
        border: '1px solid rgba(255, 248, 220, 0.5)',
        padding: 0,
        cursor: 'pointer',
        boxShadow: '0 0 18px 4px rgba(253, 246, 227, 0.4)',
        zIndex: 45,
      }}
    />
  );
}

const SWITCHER_DISMISSED_KEY = 'dt-world-switcher-dismissed';

function MobileFallback() {
  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-center gap-6 font-mono"
      style={{ background: 'var(--dt-bg)', color: 'var(--dt-text)' }}
    >
      <p className="text-lg text-center px-6" style={{ color: 'var(--dt-accent-70)' }}>
        Desktop experience requires a larger screen.
      </p>
      <nav className="flex flex-col items-center gap-3 text-sm">
        <a href="/projects" className="underline hover:text-white transition-colors">/projects</a>
        <a href="/blog" className="underline hover:text-white transition-colors">/blog</a>
        <a href="/contact" className="underline hover:text-white transition-colors">/contact</a>
      </nav>
    </div>
  );
}

export default function Desktop({ githubData, initialWorld = 'ghibli', initialApp, autoOpen = true, onExitOs }) {
  const openWindow = useWindowStore((s) => s.openWindow);
  const startCycle = useSeasonStore((s) => s.startCycle);
  const stopCycle = useSeasonStore((s) => s.stopCycle);
  const currentRegion = useSeasonStore((s) => s.currentRegion);
  const pinnedWallpaperId  = usePrefsStore((s) => s.pinnedWallpaperId);
  const animateWallpaper   = usePrefsStore((s) => s.animateWallpaper);
  const atmosphereEnabled  = usePrefsStore((s) => s.atmosphereEnabled);
  const mascotVisible      = usePrefsStore((s) => s.mascotVisible);
  const kitsuneModeEnabled = usePrefsStore((s) => s.kitsuneModeEnabled);
  const ghibliSceneIndex   = usePrefsStore((s) => s.ghibliSceneIndex);
  const live3DWallpaper    = usePrefsStore((s) => s.live3DWallpaper);
  const resolvedInitialWorld = initialWorld && isWorldId(initialWorld) ? initialWorld : 'ghibli';
  const [isMobile, setIsMobile] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [currentWorldId, setCurrentWorldId] = useState(resolvedInitialWorld);
  const [showWorldSwitcher, setShowWorldSwitcher] = useState(false);
  const [eggToast, setEggToast] = useState(null);

  // Konami code listener — sets kitsuneModeEnabled. If the v0.8-kitsune branch
  // doesn't define the activation effect yet, the flag still flips and the toast
  // makes the unlock observable.
  useEffect(() => {
    const SEQUENCE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    let buffer = [];
    const handler = (e) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      buffer = [...buffer, key].slice(-SEQUENCE.length);
      if (buffer.length === SEQUENCE.length && SEQUENCE.every((k, i) => k === buffer[i])) {
        buffer = [];
        usePrefsStore.setState({ kitsuneModeEnabled: true });
        setEggToast('Kitsune Mode unlocked');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // 90s idle → fleeting toast. Resets on any input event.
  useEffect(() => {
    let timerId;
    const reset = () => {
      clearTimeout(timerId);
      timerId = setTimeout(() => setEggToast('The desktop dreams…'), 90 * 1000);
    };
    reset();
    const evs = ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart'];
    evs.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      clearTimeout(timerId);
      evs.forEach((e) => window.removeEventListener(e, reset));
    };
  }, []);

  // Auto-clear the toast after 3.2s.
  useEffect(() => {
    if (!eggToast) return;
    const id = setTimeout(() => setEggToast(null), 3200);
    return () => clearTimeout(id);
  }, [eggToast]);

  // Egg: type "kon" anywhere (not in an input) — the kitsune greeting.
  useEffect(() => {
    const WORD = 'kon';
    let buf = '';
    const handler = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) return;
      if (e.key.length !== 1) { buf = ''; return; }
      buf = (buf + e.key.toLowerCase()).slice(-WORD.length);
      if (buf === WORD) {
        buf = '';
        setEggToast('kon kon! 🦊');
        window.dispatchEvent(new CustomEvent('mascot-clicked'));
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Egg: type "fox" anywhere (not in an input) — the spirit reveals itself.
  useEffect(() => {
    const WORD = 'fox';
    let buf = '';
    const handler = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) return;
      if (e.key.length !== 1) { buf = ''; return; }
      buf = (buf + e.key.toLowerCase()).slice(-WORD.length);
      if (buf === WORD) {
        buf = '';
        setEggToast('A fox slips through the mist. 🌫️');
        window.dispatchEvent(new CustomEvent('mascot-clicked'));
        window.dispatchEvent(new CustomEvent('brand-flash'));
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Egg: double-Shift within 400 ms (not in an input) — the world stirs.
  useEffect(() => {
    let lastShift = 0;
    const handler = (e) => {
      if (e.key !== 'Shift') return;
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) return;
      const now = Date.now();
      if (now - lastShift < 400) {
        lastShift = 0;
        setEggToast('The veil between worlds thins…');
        window.dispatchEvent(new CustomEvent('brand-flash'));
      } else {
        lastShift = now;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Egg: midnight (00:00 local) — fires once per calendar day.
  useEffect(() => {
    const SEEN_KEY = 'dt-egg-midnight-seen';
    let timerId;
    const schedule = () => {
      const now = new Date();
      const todayStr = now.toDateString();
      const msTillMidnight =
        (23 - now.getHours()) * 3600000 +
        (59 - now.getMinutes()) * 60000 +
        (60 - now.getSeconds()) * 1000;
      timerId = setTimeout(() => {
        const fireDate = new Date().toDateString();
        if (localStorage.getItem(SEEN_KEY) !== fireDate) {
          localStorage.setItem(SEEN_KEY, fireDate);
          setEggToast('The witching hour. 🌑');
          window.dispatchEvent(new CustomEvent('brand-flash'));
        }
        schedule();
      }, msTillMidnight);
    };
    // Only arm if not already triggered today (handles page loads near midnight)
    if (localStorage.getItem(SEEN_KEY) !== new Date().toDateString()) {
      schedule();
    }
    return () => clearTimeout(timerId);
  }, []);

  // Egg: Halloween — Oct 31st auto-shows a spooky toast once per calendar day.
  useEffect(() => {
    const SEEN_KEY = 'dt-egg-halloween-seen';
    const today = new Date();
    const todayStr = today.toDateString();
    if (today.getMonth() === 9 && today.getDate() === 31 && localStorage.getItem(SEEN_KEY) !== todayStr) {
      localStorage.setItem(SEEN_KEY, todayStr);
      const id = setTimeout(() => {
        setEggToast('The spirits roam tonight. 🎃');
        window.dispatchEvent(new CustomEvent('brand-flash'));
      }, 2000);
      return () => clearTimeout(id);
    }
  }, []);

  // Egg: type "kitsune" anywhere (not in an input) — the full name summons more.
  useEffect(() => {
    const WORD = 'kitsune';
    let buf = '';
    const handler = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) return;
      if (e.key.length !== 1) { buf = ''; return; }
      buf = (buf + e.key.toLowerCase()).slice(-WORD.length);
      if (buf === WORD) {
        buf = '';
        setEggToast('九尾の狐. The nine-tailed fox awakens. 🦊✨');
        window.dispatchEvent(new CustomEvent('mascot-clicked'));
        window.dispatchEvent(new CustomEvent('brand-flash'));
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Egg: New Year's Day — fires once per calendar day on Jan 1st.
  useEffect(() => {
    const SEEN_KEY = 'dt-egg-newyear-seen';
    const today = new Date();
    const todayStr = today.toDateString();
    if (today.getMonth() === 0 && today.getDate() === 1 && localStorage.getItem(SEEN_KEY) !== todayStr) {
      localStorage.setItem(SEEN_KEY, todayStr);
      const id = setTimeout(() => {
        setEggToast('A new world begins. Happy New Year. 🎆');
        window.dispatchEvent(new CustomEvent('brand-flash'));
      }, 1500);
      return () => clearTimeout(id);
    }
  }, []);

  // Egg: 7 rapid clicks on bare desktop within 3 seconds — the hidden layer.
  const desktopClicksRef = useRef([]);
  const handleDesktopRapidClick = useCallback((e) => {
    if (
      e.target !== e.currentTarget &&
      !e.target.classList.contains('desktop-canvas') &&
      !e.target.classList.contains('desktop-bg-layer')
    ) return;
    const now = Date.now();
    desktopClicksRef.current = [...desktopClicksRef.current, now].filter((t) => now - t <= 3000);
    if (desktopClicksRef.current.length >= 7) {
      desktopClicksRef.current = [];
      setEggToast('You found the hidden layer. 🌀');
      window.dispatchEvent(new CustomEvent('brand-flash'));
    }
  }, []);

  // Egg: rapid world-switching — 3+ world changes within 8 seconds = "The worlds blur…"
  const worldChangesRef = useRef([]);
  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.initial) return;
      const now = Date.now();
      worldChangesRef.current = [...worldChangesRef.current, now].filter((t) => now - t <= 8000);
      if (worldChangesRef.current.length >= 3) {
        worldChangesRef.current = [];
        setEggToast('The worlds blur…');
      }
    };
    window.addEventListener('worldchange', handler);
    return () => window.removeEventListener('worldchange', handler);
  }, []);

  // Mobile detection on mount + resize
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Apply the requested initial world (defaulting to Ghibli, never overridden by stale storage)
  // before opening initial windows so window sizing/titles and menu pickers match immediately.
  useEffect(() => {
    const canvas = document.querySelector('.desktop-canvas');
    if (!canvas) return;

    const worldToApply = resolvedInitialWorld;
    applyWorld(canvas, worldToApply);
    setCurrentWorldId(worldToApply);
    try {
      localStorage.setItem(WORLD_STORAGE_KEY, worldToApply);
    } catch {
      // Ignore storage write failures in private browsing modes.
    }
    window.dispatchEvent(new CustomEvent('worldchange', { detail: { worldId: worldToApply, initial: true } }));

    // Start seasonal cycle if the active world is GoT
    if (worldToApply === 'got') {
      const gotWorld = WORLDS.find((w) => w.id === 'got');
      if (gotWorld) startCycle(gotWorld);
    } else {
      stopCycle();
    }

    // Listen for world changes dispatched by WorldPicker / ContextMenu / TrayMenu
    const handleWorldChange = (e) => {
      if (e.detail?.initial) return;
      const newWorldId = e.detail?.worldId ?? null;
      setCurrentWorldId(newWorldId);
      if (newWorldId && isWorldId(newWorldId)) {
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('os', newWorldId);
          window.history.replaceState(window.history.state, '', url);
        } catch {
          // Ignore URL sync failures.
        }
      }
      if (newWorldId === 'got') {
        const gotWorld = WORLDS.find((w) => w.id === 'got');
        if (gotWorld) startCycle(gotWorld);
      } else {
        stopCycle();
      }
    };
    window.addEventListener('worldchange', handleWorldChange);
    return () => {
      window.removeEventListener('worldchange', handleWorldChange);
      stopCycle();
    };
  }, [resolvedInitialWorld, startCycle, stopCycle]);

  // Open initialApp on mount, or the Projects window by default — gated on
  // autoOpen so the welcome lock-screen doesn't spawn a window before the user enters.
  useEffect(() => {
    if (!autoOpen) return;
    if (initialApp) {
      openWindow(initialApp);
    } else {
      openWindow('filemanager');
    }
    return () => {
      useWindowStore.setState({ windows: [] });
    };
  }, [autoOpen, initialApp, openWindow]);

  // Welcome landing → open a specific app after the enter transition
  useEffect(() => {
    const handler = (e) => openWindow(e.detail.appId);
    window.addEventListener('open-app', handler);
    return () => window.removeEventListener('open-app', handler);
  }, [openWindow]);

  // When the seasonal region changes (GoT world), re-apply world vars + update wallpaper
  useEffect(() => {
    if (!currentRegion || currentWorldId !== 'got') return;
    const canvas = document.querySelector('.desktop-canvas');
    if (!canvas) return;
    applyWorld(canvas, 'got', currentRegion);
  }, [currentRegion, currentWorldId]);

  // World switcher popup — appears after 5 minutes
  useEffect(() => {
    if (localStorage.getItem(SWITCHER_DISMISSED_KEY) === 'true') return;

    let timerId = setTimeout(() => {
      setShowWorldSwitcher(true);
    }, 5 * 60 * 1000);

    // Reset timer when world changes
    const handleWorldChange = () => {
      setShowWorldSwitcher(false);
      clearTimeout(timerId);
      timerId = setTimeout(() => {
        setShowWorldSwitcher(true);
      }, 5 * 60 * 1000);
    };

    window.addEventListener('worldchange', handleWorldChange);
    return () => {
      clearTimeout(timerId);
      window.removeEventListener('worldchange', handleWorldChange);
    };
  }, []);

  // Ctrl+Shift+W returns to the portfolio (skip if typing in input)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'w') {
        const tag = e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) return;
        e.preventDefault();
        onExitOs?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onExitOs]);

  // Dev API: window.__kitsune.set(bool) / .enable() / .disable()
  // Not for production — useful for DevTools debugging.
  useEffect(() => {
    window.__kitsune = {
      set:     (v) => usePrefsStore.setState({ kitsuneModeEnabled: Boolean(v) }),
      enable:  () => usePrefsStore.setState({ kitsuneModeEnabled: true }),
      disable: () => usePrefsStore.setState({ kitsuneModeEnabled: false }),
    };
    return () => { delete window.__kitsune; };
  }, []);

  const handleWorldSwitcherClose = useCallback(() => {
    setShowWorldSwitcher(false);
  }, []);

  const handleWorldSwitcherDontShow = useCallback(() => {
    setShowWorldSwitcher(false);
    localStorage.setItem(SWITCHER_DISMISSED_KEY, 'true');
  }, []);

  const handleDesktopClick = useCallback((e) => {
    setContextMenu(null);
    handleDesktopRapidClick(e);
  }, [handleDesktopRapidClick]);

  const handleMoonEgg = useCallback(() => {
    setEggToast('The moon listens.');
    window.dispatchEvent(new CustomEvent('mascot-clicked'));
    window.dispatchEvent(new CustomEvent('brand-flash'));
  }, []);

  const handleContextMenu = useCallback((e) => {
    if (
      e.target.closest('[data-kitsune-platform]') ||
      e.target.closest('[data-kitsune-dock]') ||
      e.target.closest('.window-panel')
    ) return;
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY });
  }, []);

  if (isMobile) {
    return <MobileFallback />;
  }

  const currentWorldConfig = currentWorldId ? WORLDS.find((w) => w.id === currentWorldId) : null;

  // Derive active wallpaper entry (may be string or object); normalizeWallpaper handles both.
  // For worlds with regions (GoT), use the active region's wallpaper; prefsStore pin overrides src.
  const rawWallpaperEntry = currentWorldConfig?.regions && currentRegion
    ? (currentWorldConfig.regions[currentRegion]?.wallpaper ?? currentWorldConfig.wallpaper)
    : currentWorldConfig?.wallpaper;

  const normalizedWallpaper = normalizeWallpaper(rawWallpaperEntry);

  // When a wallpaper is pinned by src path, keep that src; in Ghibli auto mode, use selected live scene.
  const activeWallpaperSrc = pinnedWallpaperId !== 'auto'
    ? pinnedWallpaperId
    : currentWorldId === 'ghibli'
      ? GHIBLI_SCENES[(ghibliSceneIndex ?? 0) % GHIBLI_SCENES.length].src
      : normalizedWallpaper.src;

  const showLive3DIsland = currentWorldId === 'ghibli' && live3DWallpaper;

  // Resolve mascot: region override (GoT) wins; falls back to world-level mascot.
  const activeMascot = (currentWorldConfig?.regions && currentRegion
    ? (currentWorldConfig.regions[currentRegion]?.mascot ?? currentWorldConfig.mascot)
    : currentWorldConfig?.mascot) || null;

  return (
    <TooltipProvider>
    <div
      className="desktop-canvas dark"
      style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: 'var(--dt-bg)' }}
      onClick={handleDesktopClick}
      onContextMenu={handleContextMenu}
    >
      {/* Unified Three.js living wallpaper backdrop (wind, clouds, birds, embers, snow, parallax) or opt-in Live 3D Island */}
      {showLive3DIsland ? (
        <div
          aria-hidden="true"
          style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}
        >
          <GhibliIslandScene backgroundMode />
        </div>
      ) : (
        activeWallpaperSrc && (
          <WorldBackdropCanvas
            wallpaperSrc={activeWallpaperSrc}
            worldId={currentWorldId || 'ghibli'}
            regionId={currentRegion}
            enabled={animateWallpaper && atmosphereEnabled}
            zIndex={0}
          />
        )
      )}

      {/* World tint overlay — subtle mood layer above wallpaper, below windows */}
      <TintOverlay />

      {/* Gradient wallpaper layer — tints the image (or standalone gradient) */}
      <div
        className="desktop-bg-layer desktop-wallpaper-layer absolute inset-0"
        style={{
          backgroundImage: 'var(--dt-wallpaper-gradient)',
          backgroundSize: 'var(--dt-wallpaper-gradient-size)',
          zIndex: 1,
        }}
      />

      {/* Fog vignette overlay — atmospheric edges per world */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'var(--dt-overlay-vignette, none)',
          zIndex: 2,
        }}
      />

      {/* Grain texture overlay — subtle noise per world */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          opacity: 'var(--dt-overlay-grain, 0)',
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E")`,
          backgroundSize: '200px 200px',
          zIndex: 3,
        }}
      />

      {/* Scanline overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            `repeating-linear-gradient(0deg, var(--dt-scanline-color), var(--dt-scanline-color) 1px, transparent 1px, transparent 3px)`,
          zIndex: 4,
        }}
      />

      {/* Desktop watermark — world-specific large faded text */}
      {currentWorldConfig?.desktopWatermark && (
        <div
          className="absolute pointer-events-none select-none"
          style={{
            bottom: '80px',
            left: '50%',
            transform: 'translateX(-50%)',
            fontFamily: 'var(--dt-font-heading)',
            fontSize: '120px',
            fontWeight: 700,
            letterSpacing: '20px',
            color: 'var(--dt-accent-03)',
            zIndex: 5,
            whiteSpace: 'nowrap',
          }}
        >
          {currentWorldConfig.desktopWatermark}
        </div>
      )}

      {/* Intro sticky note — top-right, below windows, clicks pass through */}
      <StickyNote worldId={currentWorldId} />

      {/* Window Manager */}
      <WindowManager />

      {/* World-scoped document title — restores portfolio title when leaving OS */}
      <WorldHead worldId={currentWorldId} />

      {/* Top horizontal MenuBar (PostHog-style) */}
      <MenuBar slimMode={currentWorldId === 'ghibli'} onExitOs={onExitOs} />

      {/* Slim right-side icon strip — hidden in Ghibli (dock handles navigation there) */}
      {currentWorldId !== 'ghibli' && <IconStrip />}

      {/* Themed animated mascot — bottom-right, calm idle + click animations with synced audio */}
      {activeMascot && mascotVisible && (
        <Mascot
          idle={activeMascot.idle}
          poses={activeMascot.poses}
          animations={activeMascot.animations}
          alt={activeMascot.alt}
          size={activeMascot.size || 120}
        />
      )}

      {/* Ghibli-only moon — 3 clicks within 5s = easter egg */}
      {currentWorldId === 'ghibli' && <GhibliMoon onTrigger={handleMoonEgg} />}

      {/* Ghibli dock — fixed bottom-center, additive to IconStrip */}
      <GhibliDock worldId={currentWorldId} />

      {/* Context menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
          onExitOs={onExitOs}
        />
      )}

      {/* World Switcher Popup */}
      <WorldSwitcherPopup
        isOpen={showWorldSwitcher}
        onClose={handleWorldSwitcherClose}
        onDontShowAgain={handleWorldSwitcherDontShow}
      />

      {/* Kitsune Mode — lazy-loaded easter egg, gated on prefsStore.kitsuneModeEnabled */}
      {kitsuneModeEnabled && (
        <Suspense fallback={null}>
          <KitsuneMode />
        </Suspense>
      )}

      {/* Easter-egg toasts (Konami unlock, 90s idle) */}
      {eggToast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: currentWorldId === 'ghibli' ? 108 : 24,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--dt-context-bg)',
            border: '1px solid var(--dt-accent-border)',
            borderRadius: 'var(--dt-window-radius, 8px)',
            boxShadow: 'var(--dt-shadow-focused)',
            backdropFilter: 'var(--dt-window-blur)',
            WebkitBackdropFilter: 'var(--dt-window-blur)',
            padding: '8px 16px',
            fontFamily: 'var(--dt-font-mono)',
            fontSize: 12,
            color: 'var(--dt-text)',
            zIndex: 400,
          }}
        >
          {eggToast}
        </div>
      )}

    </div>
    </TooltipProvider>
  );
}
