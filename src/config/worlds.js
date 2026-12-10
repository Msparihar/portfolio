// src/config/worlds.js
// Worlds system — complete aesthetic transformations beyond simple color themes.
// Each World includes color vars (same --dt-* tokens), fonts, CSS class, and boot customization.
// applyWorld() works like applyTheme() but also manages the world CSS class on the canvas.

import { BASE_THEME_VARS } from './themes';

export const WORLD_STORAGE_KEY = 'portfolio_world';

export const GHIBLI_SCENES = [
  { id: 'windswept-meadow',   name: 'Windswept Meadow',    src: '/images/worlds/ghibli/scenes/01-windswept-meadow.webp' },
  { id: 'cliffside-windmill', name: 'Coastal Windmill',    src: '/images/worlds/ghibli/scenes/02-cliffside-windmill.webp' },
  { id: 'hilltop-cottage',    name: 'Sunlit Cottage',      src: '/images/worlds/ghibli/scenes/03-hilltop-cottage.webp' },
  { id: 'forest-shrine',      name: 'Mossy Forest Shrine', src: '/images/worlds/ghibli/scenes/04-forest-shrine.webp' },
  { id: 'lakeside-train',     name: 'Mirror Lake',         src: '/images/worlds/ghibli/scenes/05-lakeside-train.webp' },
  { id: 'tea-terraces',       name: 'Misty Tea Terraces',  src: '/images/worlds/ghibli/scenes/06-tea-terraces.webp' },
  { id: 'floating-arch',      name: 'Mossy Aqueduct',      src: '/images/worlds/ghibli/scenes/07-floating-arch.webp' },
  { id: 'sakura-ridge',       name: 'Sakura Ridge',        src: '/images/worlds/ghibli/scenes/08-sakura-ridge.webp' },
  { id: 'golden-hour-valley', name: 'Golden Hour Valley',  src: '/images/worlds/ghibli/scenes/09-golden-hour-valley.webp' },
  { id: 'breezy-orchard',     name: 'Highland Orchard',    src: '/images/worlds/ghibli/scenes/10-breezy-orchard.webp' },
];

const GHIBLI_IDLE_FRAMES = Array.from(
  { length: 20 },
  (_, index) => `/images/mascot/ghibli/idle-loop/frame-${String(index + 1).padStart(2, '0')}.png`
);

/**
 * Normalize a wallpaper entry to a full object shape.
 * Supports plain strings for backward compat.
 * @param {string|{src:string, vibe?:string, particles?:object}|null|undefined} entry
 * @returns {{src:string|null, vibe:string, particles:{type:string,count:number,speed:number,windX:number}}}
 */
export function normalizeWallpaper(entry) {
  const defaults = { type: 'dust', count: 30, speed: 0.4, windX: 0.1 };
  if (!entry) return { src: null, vibe: 'neutral', particles: defaults };
  if (typeof entry === 'string') return { src: entry, vibe: 'neutral', particles: defaults };
  return {
    src: entry.src ?? null,
    vibe: entry.vibe ?? 'neutral',
    particles: { ...defaults, ...(entry.particles ?? {}) },
  };
}

export const WORLDS = [
  {
    id: 'elden-ring',
    active: true,
    name: 'Elden Ring',
    description: 'Arise, Tarnished — Obsidian dark fantasy',
    swatch: '#d6bc72',
    worldClass: 'world-elden-ring',
    wallpaper: {
      src: '/images/worlds/elden-ring/wallpaper.webp',
      vibe: 'dark-fantasy',
      particles: { type: 'dust', count: 55, speed: 0.35, windX: 0.04 },
    },
    fonts: {
      heading: 'var(--font-cinzel)',
      body: 'var(--font-crimson-text)',
    },
    brandText: 'ELDEN RING OS',
    desktopWatermark: 'TARNISHED',
    titleFormat: (title) => `「 ${title} 」`,
    bootAccentColor: { text: '#d6bc72', ok: '#f0dc9c' },
    bootLines: [
      'ELDEN RING OS v1.0',
      'Copyright (C) — The Lands Between',
      '',
      'Communing with the Erdtree.........OK',
      'Forging Sites of Grace.............OK',
      'Binding fog of war.................OK',
      'Engraving silver runes.............OK',
      'Igniting the grace.................OK',
      '',
      'Arise, Tarnished.',
      'Put these foolish ambitions to rest...',
    ],
    vars: {
      // Font vars
      '--dt-font-heading':         'Cinzel, serif',
      '--dt-font-body':            'Crimson Text, serif',
      '--dt-font-mono':            'Geist Mono, monospace',
      // Window structural vars
      '--dt-window-radius':        '2px',
      '--dt-window-border':        '1px solid rgba(214, 188, 114, 0.34)',
      // Overlay vars
      '--dt-overlay-vignette':     'radial-gradient(ellipse at 50% 50%, transparent 38%, rgba(0,0,0,0.78) 100%)',
      '--dt-overlay-grain':        '0.025',
      // Obsidian Black + Silver-Gold Palette (zero brown)
      '--dt-bg':                   '#050608',
      '--dt-surface':              'rgba(11, 12, 16, 0.94)',
      '--dt-surface-secondary':    'rgba(16, 18, 23, 0.95)',
      '--dt-surface-tertiary':     'rgba(22, 24, 31, 0.96)',
      '--dt-surface-deep':         'rgba(6, 7, 10, 0.98)',
      '--dt-surface-input':        'rgba(255, 255, 255, 0.04)',
      '--dt-text':                 '#e8eaef',
      '--dt-text-muted':           '#9298a8',
      '--dt-accent':               '#d6bc72',
      '--dt-accent-hover':         '#f2dc96',
      '--dt-accent-dim':           'rgba(214, 188, 114, 0.5)',
      '--dt-accent-soft':          'rgba(214, 188, 114, 0.08)',
      '--dt-accent-soft-2':        'rgba(214, 188, 114, 0.13)',
      '--dt-accent-border':        'rgba(148, 156, 174, 0.22)',
      '--dt-accent-border-strong': 'rgba(214, 188, 114, 0.36)',
      '--dt-accent-border-dim':    'rgba(148, 156, 174, 0.12)',
      '--dt-accent-glow':          'rgba(214, 188, 114, 0.35)',
      '--dt-accent-glow-soft':     'rgba(214, 188, 114, 0.10)',
      '--dt-accent-70':            'rgba(214, 188, 114, 0.78)',
      '--dt-accent-45':            'rgba(214, 188, 114, 0.45)',
      '--dt-accent-30':            'rgba(214, 188, 114, 0.30)',
      '--dt-accent-20':            'rgba(214, 188, 114, 0.20)',
      '--dt-accent-03':            'rgba(255, 255, 255, 0.03)',
      '--dt-titlebar-bg':          'linear-gradient(180deg, rgba(16, 18, 24, 0.98) 0%, rgba(10, 11, 15, 0.99) 100%)',
      '--dt-titlebar-shadow':      'inset 0 1px 0 rgba(214, 188, 114, 0.14), inset 0 0 12px rgba(0,0,0,0.55)',
      '--dt-titlebar-border':      'rgba(148, 156, 174, 0.22)',
      '--dt-taskbar-bg':           'linear-gradient(180deg, rgba(10, 11, 15, 0.94) 0%, rgba(5, 6, 8, 0.98) 100%)',
      '--dt-taskbar-border':       'rgba(214, 188, 114, 0.18)',
      '--dt-scrollbar-thumb':      'rgba(180, 188, 204, 0.26)',
      '--dt-scrollbar-thumb-hover':'rgba(214, 188, 114, 0.48)',
      '--dt-scrollbar-track':      'rgba(255, 255, 255, 0.02)',
      '--dt-wallpaper-dot':        'rgba(214, 188, 114, 0.04)',
      '--dt-scanline-color':       'rgba(255, 255, 255, 0.01)',
      '--dt-context-bg':           'rgba(10, 11, 15, 0.97)',
      '--dt-shadow-focused':       '0 2px 4px rgba(0,0,0,0.75), 0 10px 28px rgba(0,0,0,0.88), 0 24px 52px rgba(0,0,0,0.8), 0 0 0 1px rgba(214,188,114,0.28), 0 0 36px rgba(214,188,114,0.08)',
      '--dt-shadow-unfocused':     '0 2px 4px rgba(0,0,0,0.6), 0 8px 24px rgba(0,0,0,0.78), 0 0 0 1px rgba(148,156,174,0.16)',
      '--dt-window-blur':          'blur(10px) saturate(1.0)',
      '--dt-wallpaper-gradient':   'radial-gradient(ellipse at 50% 18%, rgba(214, 188, 114, 0.08) 0%, transparent 48%), radial-gradient(ellipse at 20% 80%, rgba(120, 134, 162, 0.08) 0%, transparent 45%)',
      '--dt-wallpaper-gradient-size': '100% 100%, 100% 100%',
      '--dt-icon-text-shadow':     '0 1px 4px rgba(0,0,0,0.95)',
      '--dt-tint-color':           'radial-gradient(ellipse at 50% 50%, rgba(8, 10, 14, 0) 35%, rgba(3, 4, 6, 0.72) 100%)',
      '--dt-tint-opacity':         '0.22',
      '--dt-mascot-shadow':        'drop-shadow(0 6px 12px rgba(0,0,0,0.75)) drop-shadow(0 0 18px rgba(214,188,114,0.22))',
    },
    mascot: {
      idle: '/images/mascot/animated/elden-ring-idle.webp',
      poses: {
        idle: '/images/mascot/animated/elden-ring-idle.webp',
      },
      animations: [
        { id: 'elden-sword', label: 'Sword Flourish',    strip: '/images/mascot/animated/elden-sword-strip.webp', audio: '/audio/mascot/elden-sword.mp3', frames: 9, fps: 5 },
        { id: 'elden-grace', label: 'Site of Grace',     strip: '/images/mascot/animated/elden-grace-strip.webp', audio: '/audio/mascot/elden-grace.mp3', frames: 9, fps: 5 },
        { id: 'elden-flask', label: 'Crimson Flask Heal', strip: '/images/mascot/animated/elden-flask-strip.webp', audio: '/audio/mascot/elden-flask.mp3', frames: 9, fps: 5 },
      ],
      alt: 'Runic silver knight',
      size: 126,
    },
  },
  {
    id: 'ghibli',
    active: true,
    name: 'Studio Ghibli',
    description: 'Warm, nature-inspired, Miyazaki aesthetic',
    swatch: '#4a7c59',
    worldClass: 'world-ghibli',
    wallpaper: {
      src: '/images/worlds/ghibli/wallpaper.webp',
      vibe: 'nature',
      particles: { type: 'pollen', count: 50, speed: 0.25, windX: 0.12 },
    },
    fonts: {
      heading: 'var(--font-newsreader)',
      body: 'var(--font-geist)',
    },
    brandText: 'GHIBLI OS',
    desktopWatermark: null,
    titleFormat: (title) => `✿ ${title}`,
    bootAccentColor: { text: '#4a7c59', ok: '#8bc49e' },
    bootLines: [
      'GHIBLI OS v1.0',
      'Copyright (C) — The Spirit\'s Garden',
      '',
      'Planting seeds of creation.........OK',
      'Growing the forest canopy..........OK',
      'Awakening forest spirits...........OK',
      'Warming the hearth.................OK',
      'Opening the garden gate............OK',
      '',
      'Welcome to the forest.',
      'Every pixel grows with care...',
    ],
    vars: {
      // Font vars
      '--dt-font-heading':         'Newsreader, serif',
      '--dt-font-body':            'Geist, sans-serif',
      '--dt-font-mono':            'Geist Mono, monospace',
      // Window structural vars
      '--dt-window-radius':        '16px',
      '--dt-window-border':        '1px solid rgba(224, 212, 192, 0.6)',
      // Overlay vars
      '--dt-overlay-vignette':     'none',
      '--dt-overlay-grain':        '0',
      // Colors
      '--dt-bg':                   '#121c15',
      '--dt-surface':              'rgba(250, 246, 237, 0.80)',
      '--dt-surface-secondary':    'rgba(242, 236, 223, 0.82)',
      '--dt-surface-tertiary':     'rgba(233, 225, 208, 0.84)',
      '--dt-surface-deep':         'rgba(240, 232, 216, 0.86)',
      '--dt-surface-input':        'rgba(74, 124, 89, 0.06)',
      '--dt-text':                 '#2f4937',
      '--dt-text-muted':           '#59685a',
      '--dt-accent':               '#285d3c',
      '--dt-accent-hover':         '#204f32',
      '--dt-accent-dim':           'rgba(74, 124, 89, 0.5)',
      '--dt-accent-soft':          'rgba(74, 124, 89, 0.08)',
      '--dt-accent-soft-2':        'rgba(74, 124, 89, 0.12)',
      '--dt-accent-border':        'rgba(224, 212, 192, 0.8)',
      '--dt-accent-border-strong': 'rgba(224, 212, 192, 1.0)',
      '--dt-accent-border-dim':    'rgba(224, 212, 192, 0.4)',
      '--dt-accent-glow':          'rgba(74, 124, 89, 0.3)',
      '--dt-accent-glow-soft':     'rgba(74, 124, 89, 0.08)',
      '--dt-accent-70':            'rgba(40, 93, 60, 0.86)',
      '--dt-accent-45':            'rgba(74, 124, 89, 0.45)',
      '--dt-accent-30':            'rgba(74, 124, 89, 0.3)',
      '--dt-accent-20':            'rgba(74, 124, 89, 0.2)',
      '--dt-accent-03':            'rgba(74, 124, 89, 0.03)',
      '--dt-titlebar-bg':          'linear-gradient(180deg, rgba(240, 232, 216, 0.95) 0%, rgba(250, 246, 237, 0.95) 100%)',
      '--dt-titlebar-shadow':      'inset 0 -1px 0 rgba(224, 212, 192, 0.6)',
      '--dt-titlebar-border':      'rgba(224, 212, 192, 0.8)',
      '--dt-taskbar-bg':           'linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(250, 246, 237, 0.96) 100%)',
      '--dt-taskbar-border':       'rgba(200, 191, 176, 0.8)',
      '--dt-scrollbar-thumb':      'rgba(74, 124, 89, 0.25)',
      '--dt-scrollbar-thumb-hover':'rgba(74, 124, 89, 0.4)',
      '--dt-scrollbar-track':      'rgba(74, 124, 89, 0.04)',
      '--dt-wallpaper-dot':        'rgba(74, 124, 89, 0.0)',
      '--dt-scanline-color':       'rgba(0, 0, 0, 0.0)',
      '--dt-context-bg':           'rgba(250, 246, 237, 0.95)',
      '--dt-tooltip-bg':           'rgba(28, 50, 34, 0.96)',
      '--dt-tooltip-text':         '#fbf8ed',
      '--dt-tooltip-border':       'rgba(255, 255, 255, 0.22)',
      '--dt-shadow-focused':       '0 2px 4px rgba(45, 52, 54, 0.08), 0 8px 32px rgba(45, 52, 54, 0.12), 0 0 0 1px rgba(224, 212, 192, 0.6)',
      '--dt-shadow-unfocused':     '0 2px 4px rgba(45, 52, 54, 0.05), 0 4px 16px rgba(45, 52, 54, 0.08), 0 0 0 1px rgba(224, 212, 192, 0.4)',
      '--dt-window-blur':          'none',
      '--dt-wallpaper-gradient':   'radial-gradient(ellipse at 30% 40%, rgba(74, 124, 89, 0.12) 0%, transparent 55%), radial-gradient(ellipse at 75% 70%, rgba(240, 232, 216, 0.18) 0%, transparent 50%), radial-gradient(ellipse at 50% 100%, rgba(212, 232, 208, 0.10) 0%, transparent 45%), linear-gradient(160deg, rgba(212, 232, 208, 0.15) 0%, rgba(250, 246, 237, 0.10) 100%)',
      '--dt-wallpaper-gradient-size': '100% 100%, 100% 100%, 100% 100%, 100% 100%',
      '--dt-icon-text-shadow':     '0 1px 2px rgba(0,0,0,0.15)',
      '--dt-tint-color':           'linear-gradient(135deg, rgba(255, 244, 214, 0.9) 0%, rgba(180, 210, 180, 0.7) 100%)',
      '--dt-tint-opacity':         '0.06',
      '--dt-mascot-shadow':        'drop-shadow(0 4px 8px rgba(45,52,54,0.18)) drop-shadow(0 8px 16px rgba(45,52,54,0.12))',
      '--dt-menubar-bg':           'rgba(253, 250, 242, 0.82)',
      '--dt-menubar-border':       'rgba(255, 255, 255, 0.60)',
      '--dt-menubar-link':         '#33442f',
      '--dt-menubar-link-muted':   '#6f7e63',
      '--dt-menubar-link-hover':   '#3a6a49',
      '--dt-menubar-text-glow':    'none',
      '--dt-menubar-font-tray':    'Geist, sans-serif',
    },
    mascot: {
      idle: '/images/mascot/animated/ghibli-idle.webp',
      poses: {
        idle: '/images/mascot/animated/ghibli-idle.webp',
      },
      idleFrames: GHIBLI_IDLE_FRAMES,
      animations: [
        { id: 'ghibli-hop',    label: 'Happy Hop',     strip: '/images/mascot/animated/ghibli-hop-strip.webp',    audio: '/audio/mascot/ghibli-hop.mp3',    frames: 9, fps: 5 },
        { id: 'ghibli-chime',  label: 'Spirit Chime',  strip: '/images/mascot/animated/ghibli-chime-strip.webp',  audio: '/audio/mascot/ghibli-chime.mp3',  frames: 9, fps: 5 },
        { id: 'ghibli-sneeze', label: 'Tiny Sneeze',   strip: '/images/mascot/animated/ghibli-sneeze-strip.webp', audio: '/audio/mascot/ghibli-sneeze.mp3', frames: 9, fps: 5 },
        { id: 'ghibli-pounce', label: 'Playful Pounce',strip: '/images/mascot/animated/ghibli-pounce-strip.webp', audio: '/audio/mascot/ghibli-pounce.mp3', frames: 9, fps: 5 },
        { id: 'ghibli-nap',    label: 'Sleepy Nap',    strip: '/images/mascot/animated/ghibli-nap-strip.webp',    audio: '/audio/mascot/ghibli-nap.mp3',    frames: 9, fps: 5 },
      ],
      alt: 'Forest spirit kitsune',
      size: 118,
    },
  },
  {
    id: 'got',
    active: true,
    name: 'Game of Thrones',
    description: 'Westeros — Four houses, one realm',
    swatch: '#1a3a5c',
    worldClass: 'world-got',
    fonts: { heading: 'var(--font-im-fell-english)', body: 'var(--font-geist)' },
    wallpaper: {
      src: '/images/worlds/got/north/wallpaper.webp',
      vibe: 'winter',
      particles: { type: 'snow', count: 60, speed: 0.5, windX: 0.08 },
    },
    brandText: 'WinterfellOS',
    desktopWatermark: null,
    titleFormat: null,
    defaultRegion: 'north',
    seasonalCycle: {
      enabled: true,
      intervalMs: 5 * 60 * 1000,
      order: ['north', 'kings-landing', 'nights-watch', 'dragonstone'],
    },
    bootAccentColor: { text: '#4a9eda', ok: '#6bb8e8' },
    bootLines: [
      'WINTERFELL OS v1.0',
      'House Stark — Winter Is Coming',
      '',
      'Forging Valyrian steel...........OK',
      'Rallying the bannermen...........OK',
      'Scouting beyond the Wall.........OK',
      'Feeding the direwolves...........OK',
      'Lighting the heart tree..........OK',
      '',
      'The North remembers.',
      'Winter is coming...',
    ],
    regions: {
      'north': {
        name: 'The North',
        house: 'Stark',
        swatch: '#4a9eda',
        wallpaper: {
          src: '/images/worlds/got/north/wallpaper.webp',
          vibe: 'winter',
          particles: { type: 'snow', count: 60, speed: 0.5, windX: 0.08 },
        },
        bootAccentColor: { text: '#4a9eda', ok: '#6bb8e8' },
        vars: {
          '--dt-bg': '#0d1b2a',
          '--dt-surface': 'rgba(26, 58, 92, 0.85)',
          '--dt-surface-secondary': 'rgba(33, 72, 110, 0.88)',
          '--dt-surface-tertiary': 'rgba(40, 86, 128, 0.90)',
          '--dt-surface-deep': 'rgba(13, 27, 42, 0.95)',
          '--dt-surface-input': 'rgba(74, 158, 218, 0.08)',
          '--dt-text': '#e8edf2',
          '--dt-text-muted': '#8ba4b8',
          '--dt-accent': '#4a9eda',
          '--dt-accent-hover': '#6bb8e8',
          '--dt-accent-dim': 'rgba(74, 158, 218, 0.5)',
          '--dt-accent-soft': 'rgba(74, 158, 218, 0.08)',
          '--dt-accent-soft-2': 'rgba(74, 158, 218, 0.12)',
          '--dt-accent-border': 'rgba(74, 158, 218, 0.2)',
          '--dt-accent-border-strong': 'rgba(74, 158, 218, 0.35)',
          '--dt-accent-border-dim': 'rgba(74, 158, 218, 0.1)',
          '--dt-accent-glow': 'rgba(74, 158, 218, 0.3)',
          '--dt-accent-glow-soft': 'rgba(74, 158, 218, 0.08)',
          '--dt-accent-70': 'rgba(74, 158, 218, 0.7)',
          '--dt-accent-45': 'rgba(74, 158, 218, 0.45)',
          '--dt-accent-30': 'rgba(74, 158, 218, 0.3)',
          '--dt-accent-20': 'rgba(74, 158, 218, 0.2)',
          '--dt-accent-03': 'rgba(74, 158, 218, 0.03)',
          '--dt-titlebar-bg': 'linear-gradient(180deg, rgba(26, 58, 92, 0.95) 0%, rgba(13, 27, 42, 0.97) 100%)',
          '--dt-titlebar-shadow': 'inset 0 1px 0 rgba(74, 158, 218, 0.1)',
          '--dt-titlebar-border': 'rgba(74, 158, 218, 0.2)',
          '--dt-taskbar-bg': 'linear-gradient(180deg, rgba(13, 27, 42, 0.92) 0%, rgba(8, 16, 28, 0.96) 100%)',
          '--dt-taskbar-border': 'rgba(74, 158, 218, 0.15)',
          '--dt-scrollbar-thumb': 'rgba(74, 158, 218, 0.25)',
          '--dt-scrollbar-thumb-hover': 'rgba(74, 158, 218, 0.4)',
          '--dt-scrollbar-track': 'rgba(74, 158, 218, 0.04)',
          '--dt-wallpaper-dot': 'rgba(74, 158, 218, 0.04)',
          '--dt-scanline-color': 'rgba(74, 158, 218, 0.01)',
          '--dt-context-bg': 'rgba(13, 27, 42, 0.97)',
          '--dt-shadow-focused': '0 2px 4px rgba(0,0,0,0.5), 0 8px 24px rgba(0,0,0,0.7), 0 0 0 1px rgba(74,158,218,0.2)',
          '--dt-shadow-unfocused': '0 2px 4px rgba(0,0,0,0.4), 0 8px 16px rgba(0,0,0,0.5), 0 0 0 1px rgba(74,158,218,0.1)',
          '--dt-window-blur': 'blur(12px) saturate(1.1)',
          '--dt-wallpaper-gradient': 'radial-gradient(ellipse at 30% 40%, rgba(74, 158, 218, 0.15) 0%, transparent 50%), radial-gradient(ellipse at 70% 70%, rgba(168, 196, 216, 0.08) 0%, transparent 40%)',
          '--dt-wallpaper-gradient-size': '100% 100%, 100% 100%',
          '--dt-icon-text-shadow': '0 1px 3px rgba(0,0,0,0.8)',
          '--dt-tint-color': 'linear-gradient(180deg, rgba(120, 180, 230, 0.6) 0%, rgba(40, 80, 140, 0.8) 100%)',
          '--dt-tint-opacity': '0.08',
          '--dt-mascot-shadow': 'drop-shadow(0 4px 8px rgba(0,0,0,0.5)) drop-shadow(0 0 16px rgba(74,158,218,0.18))',
        },
        mascot: {
          idle: '/images/mascot/animated/got-north-idle.webp',
          poses: { idle: '/images/mascot/animated/got-north-idle.webp' },
          animations: [
            { id: 'got-north-howl', label: 'Winter Howl', strip: '/images/mascot/animated/got-north-howl-strip.webp', audio: '/audio/mascot/got-north-howl.mp3', frames: 9, fps: 5 },
          ],
          alt: 'Ghost — direwolf of Winterfell',
          size: 124,
        },
      },
      'kings-landing': {
        name: "King's Landing",
        house: 'Lannister',
        swatch: '#c9a84c',
        wallpaper: {
          src: '/images/worlds/got/kings-landing/wallpaper.webp',
          vibe: 'warm',
          particles: { type: 'petal', count: 30, speed: 0.35, windX: 0.15 },
        },
        bootAccentColor: { text: '#c9a84c', ok: '#d4a574' },
        vars: {
          '--dt-bg': '#2a1008',
          '--dt-surface': 'rgba(60, 30, 15, 0.88)',
          '--dt-surface-secondary': 'rgba(72, 38, 20, 0.90)',
          '--dt-surface-tertiary': 'rgba(85, 46, 24, 0.92)',
          '--dt-surface-deep': 'rgba(42, 16, 8, 0.95)',
          '--dt-surface-input': 'rgba(201, 168, 76, 0.08)',
          '--dt-text': '#f5e6c8',
          '--dt-text-muted': '#b8956a',
          '--dt-accent': '#c9a84c',
          '--dt-accent-hover': '#d4b85c',
          '--dt-accent-dim': 'rgba(201, 168, 76, 0.5)',
          '--dt-accent-soft': 'rgba(201, 168, 76, 0.08)',
          '--dt-accent-soft-2': 'rgba(201, 168, 76, 0.12)',
          '--dt-accent-border': 'rgba(139, 37, 0, 0.4)',
          '--dt-accent-border-strong': 'rgba(201, 168, 76, 0.3)',
          '--dt-accent-border-dim': 'rgba(139, 37, 0, 0.2)',
          '--dt-accent-glow': 'rgba(201, 168, 76, 0.3)',
          '--dt-accent-glow-soft': 'rgba(201, 168, 76, 0.08)',
          '--dt-accent-70': 'rgba(201, 168, 76, 0.7)',
          '--dt-accent-45': 'rgba(201, 168, 76, 0.45)',
          '--dt-accent-30': 'rgba(201, 168, 76, 0.3)',
          '--dt-accent-20': 'rgba(201, 168, 76, 0.2)',
          '--dt-accent-03': 'rgba(201, 168, 76, 0.03)',
          '--dt-titlebar-bg': 'linear-gradient(180deg, rgba(60, 30, 15, 0.95) 0%, rgba(42, 16, 8, 0.97) 100%)',
          '--dt-titlebar-shadow': 'inset 0 1px 0 rgba(201, 168, 76, 0.1)',
          '--dt-titlebar-border': 'rgba(201, 168, 76, 0.2)',
          '--dt-taskbar-bg': 'linear-gradient(180deg, rgba(42, 16, 8, 0.92) 0%, rgba(30, 10, 5, 0.96) 100%)',
          '--dt-taskbar-border': 'rgba(201, 168, 76, 0.15)',
          '--dt-scrollbar-thumb': 'rgba(201, 168, 76, 0.25)',
          '--dt-scrollbar-thumb-hover': 'rgba(201, 168, 76, 0.4)',
          '--dt-scrollbar-track': 'rgba(201, 168, 76, 0.04)',
          '--dt-wallpaper-dot': 'rgba(201, 168, 76, 0.04)',
          '--dt-scanline-color': 'rgba(201, 168, 76, 0.01)',
          '--dt-context-bg': 'rgba(42, 16, 8, 0.97)',
          '--dt-shadow-focused': '0 2px 4px rgba(0,0,0,0.5), 0 8px 24px rgba(0,0,0,0.7), 0 0 0 1px rgba(201,168,76,0.2)',
          '--dt-shadow-unfocused': '0 2px 4px rgba(0,0,0,0.4), 0 8px 16px rgba(0,0,0,0.5), 0 0 0 1px rgba(201,168,76,0.1)',
          '--dt-window-blur': 'blur(10px) saturate(1.0)',
          '--dt-wallpaper-gradient': 'radial-gradient(ellipse at 40% 50%, rgba(201, 168, 76, 0.12) 0%, transparent 50%), radial-gradient(ellipse at 70% 30%, rgba(212, 165, 116, 0.08) 0%, transparent 40%)',
          '--dt-wallpaper-gradient-size': '100% 100%, 100% 100%',
          '--dt-icon-text-shadow': '0 1px 3px rgba(0,0,0,0.8)',
          '--dt-tint-color': 'radial-gradient(ellipse at 50% 40%, rgba(255, 200, 120, 0) 30%, rgba(120, 40, 0, 0.6) 100%)',
          '--dt-tint-opacity': '0.10',
          '--dt-mascot-shadow': 'drop-shadow(0 4px 8px rgba(0,0,0,0.55)) drop-shadow(0 0 16px rgba(201,168,76,0.22))',
        },
        mascot: {
          idle: '/images/mascot/animated/got-kings-landing-idle.webp',
          poses: { idle: '/images/mascot/animated/got-kings-landing-idle.webp' },
          animations: [
            { id: 'got-kl-salute', label: 'Royal Salute', strip: '/images/mascot/animated/got-kl-salute-strip.webp', audio: '/audio/mascot/got-kl-salute.mp3', frames: 9, fps: 5 },
          ],
          alt: 'Golden Kingsguard knight',
          size: 124,
        },
      },
      'nights-watch': {
        name: "The Night's Watch",
        house: 'The Watch',
        swatch: '#4a9eda',
        wallpaper: {
          src: '/images/worlds/got/nights-watch/wallpaper.webp',
          vibe: 'blizzard',
          particles: { type: 'snow', count: 80, speed: 0.7, windX: 0.2 },
        },
        bootAccentColor: { text: '#4a9eda', ok: '#c8dce8' },
        vars: {
          '--dt-bg': '#0a0a0a',
          '--dt-surface': 'rgba(26, 26, 46, 0.88)',
          '--dt-surface-secondary': 'rgba(34, 34, 58, 0.90)',
          '--dt-surface-tertiary': 'rgba(42, 42, 70, 0.92)',
          '--dt-surface-deep': 'rgba(13, 13, 26, 0.95)',
          '--dt-surface-input': 'rgba(74, 158, 218, 0.06)',
          '--dt-text': '#c8dce8',
          '--dt-text-muted': '#6a7a88',
          '--dt-accent': '#4a9eda',
          '--dt-accent-hover': '#68b4e8',
          '--dt-accent-dim': 'rgba(74, 158, 218, 0.5)',
          '--dt-accent-soft': 'rgba(74, 158, 218, 0.06)',
          '--dt-accent-soft-2': 'rgba(74, 158, 218, 0.10)',
          '--dt-accent-border': 'rgba(74, 158, 218, 0.12)',
          '--dt-accent-border-strong': 'rgba(74, 158, 218, 0.25)',
          '--dt-accent-border-dim': 'rgba(74, 158, 218, 0.06)',
          '--dt-accent-glow': 'rgba(74, 158, 218, 0.2)',
          '--dt-accent-glow-soft': 'rgba(74, 158, 218, 0.05)',
          '--dt-accent-70': 'rgba(74, 158, 218, 0.7)',
          '--dt-accent-45': 'rgba(74, 158, 218, 0.45)',
          '--dt-accent-30': 'rgba(74, 158, 218, 0.3)',
          '--dt-accent-20': 'rgba(74, 158, 218, 0.2)',
          '--dt-accent-03': 'rgba(74, 158, 218, 0.03)',
          '--dt-titlebar-bg': 'linear-gradient(180deg, rgba(15, 15, 25, 0.97) 0%, rgba(10, 10, 18, 0.98) 100%)',
          '--dt-titlebar-shadow': 'inset 0 1px 0 rgba(74, 158, 218, 0.05)',
          '--dt-titlebar-border': 'rgba(74, 158, 218, 0.12)',
          '--dt-taskbar-bg': 'linear-gradient(180deg, rgba(10, 10, 15, 0.95) 0%, rgba(5, 5, 10, 0.98) 100%)',
          '--dt-taskbar-border': 'rgba(74, 158, 218, 0.10)',
          '--dt-scrollbar-thumb': 'rgba(74, 158, 218, 0.20)',
          '--dt-scrollbar-thumb-hover': 'rgba(74, 158, 218, 0.35)',
          '--dt-scrollbar-track': 'rgba(74, 158, 218, 0.03)',
          '--dt-wallpaper-dot': 'rgba(74, 158, 218, 0.02)',
          '--dt-scanline-color': 'rgba(74, 158, 218, 0.005)',
          '--dt-context-bg': 'rgba(10, 10, 18, 0.97)',
          '--dt-shadow-focused': '0 2px 4px rgba(0,0,0,0.6), 0 8px 24px rgba(0,0,0,0.8), 0 0 0 1px rgba(74,158,218,0.15)',
          '--dt-shadow-unfocused': '0 2px 4px rgba(0,0,0,0.5), 0 8px 16px rgba(0,0,0,0.6), 0 0 0 1px rgba(74,158,218,0.08)',
          '--dt-window-blur': 'blur(8px) saturate(1.0)',
          '--dt-wallpaper-gradient': 'radial-gradient(ellipse at 50% 30%, rgba(74, 158, 218, 0.06) 0%, transparent 60%)',
          '--dt-wallpaper-gradient-size': '100% 100%',
          '--dt-icon-text-shadow': '0 1px 3px rgba(0,0,0,0.8)',
          '--dt-tint-color': 'linear-gradient(180deg, rgba(20, 30, 50, 0.7) 0%, rgba(10, 15, 30, 0.95) 100%)',
          '--dt-tint-opacity': '0.10',
          '--dt-mascot-shadow': 'drop-shadow(0 4px 10px rgba(0,0,0,0.7)) drop-shadow(0 0 14px rgba(74,158,218,0.15))',
        },
        mascot: {
          idle: '/images/mascot/animated/got-nights-watch-idle.webp',
          poses: { idle: '/images/mascot/animated/got-nights-watch-idle.webp' },
          animations: [
            { id: 'got-watch-lantern', label: 'Lantern Watch', strip: '/images/mascot/animated/got-watch-lantern-strip.webp', audio: '/audio/mascot/got-watch-lantern.mp3', frames: 9, fps: 5 },
          ],
          alt: "Night's Watch ranger",
          size: 124,
        },
      },
      'dragonstone': {
        name: 'Dragonstone',
        house: 'Targaryen',
        swatch: '#c43c2c',
        wallpaper: {
          src: '/images/worlds/got/dragonstone/wallpaper.webp',
          vibe: 'volcanic',
          particles: { type: 'dust', count: 45, speed: 0.45, windX: 0.1 },
        },
        bootAccentColor: { text: '#c43c2c', ok: '#e8651a' },
        vars: {
          '--dt-bg': '#1a1012',
          '--dt-surface': 'rgba(40, 20, 25, 0.88)',
          '--dt-surface-secondary': 'rgba(52, 26, 32, 0.90)',
          '--dt-surface-tertiary': 'rgba(64, 32, 40, 0.92)',
          '--dt-surface-deep': 'rgba(26, 16, 18, 0.95)',
          '--dt-surface-input': 'rgba(196, 60, 44, 0.08)',
          '--dt-text': '#f0d0c0',
          '--dt-text-muted': '#8a6a5a',
          '--dt-accent': '#c43c2c',
          '--dt-accent-hover': '#e8651a',
          '--dt-accent-dim': 'rgba(196, 60, 44, 0.5)',
          '--dt-accent-soft': 'rgba(196, 60, 44, 0.08)',
          '--dt-accent-soft-2': 'rgba(196, 60, 44, 0.12)',
          '--dt-accent-border': 'rgba(196, 60, 44, 0.25)',
          '--dt-accent-border-strong': 'rgba(196, 60, 44, 0.4)',
          '--dt-accent-border-dim': 'rgba(196, 60, 44, 0.12)',
          '--dt-accent-glow': 'rgba(196, 60, 44, 0.3)',
          '--dt-accent-glow-soft': 'rgba(196, 60, 44, 0.08)',
          '--dt-accent-70': 'rgba(196, 60, 44, 0.7)',
          '--dt-accent-45': 'rgba(196, 60, 44, 0.45)',
          '--dt-accent-30': 'rgba(196, 60, 44, 0.3)',
          '--dt-accent-20': 'rgba(196, 60, 44, 0.2)',
          '--dt-accent-03': 'rgba(196, 60, 44, 0.03)',
          '--dt-titlebar-bg': 'linear-gradient(180deg, rgba(40, 20, 25, 0.95) 0%, rgba(26, 16, 18, 0.97) 100%)',
          '--dt-titlebar-shadow': 'inset 0 1px 0 rgba(196, 60, 44, 0.1)',
          '--dt-titlebar-border': 'rgba(196, 60, 44, 0.25)',
          '--dt-taskbar-bg': 'linear-gradient(180deg, rgba(26, 16, 18, 0.92) 0%, rgba(15, 10, 12, 0.96) 100%)',
          '--dt-taskbar-border': 'rgba(196, 60, 44, 0.15)',
          '--dt-scrollbar-thumb': 'rgba(196, 60, 44, 0.25)',
          '--dt-scrollbar-thumb-hover': 'rgba(196, 60, 44, 0.4)',
          '--dt-scrollbar-track': 'rgba(196, 60, 44, 0.04)',
          '--dt-wallpaper-dot': 'rgba(196, 60, 44, 0.03)',
          '--dt-scanline-color': 'rgba(196, 60, 44, 0.01)',
          '--dt-context-bg': 'rgba(26, 16, 18, 0.97)',
          '--dt-shadow-focused': '0 2px 4px rgba(0,0,0,0.5), 0 8px 24px rgba(0,0,0,0.7), 0 0 0 1px rgba(196,60,44,0.25)',
          '--dt-shadow-unfocused': '0 2px 4px rgba(0,0,0,0.4), 0 8px 16px rgba(0,0,0,0.5), 0 0 0 1px rgba(196,60,44,0.12)',
          '--dt-window-blur': 'blur(10px) saturate(1.0)',
          '--dt-wallpaper-gradient': 'radial-gradient(ellipse at 30% 70%, rgba(196, 60, 44, 0.15) 0%, transparent 50%), radial-gradient(ellipse at 70% 30%, rgba(232, 101, 26, 0.08) 0%, transparent 40%)',
          '--dt-wallpaper-gradient-size': '100% 100%, 100% 100%',
          '--dt-icon-text-shadow': '0 1px 3px rgba(0,0,0,0.8)',
          '--dt-tint-color': 'radial-gradient(ellipse at 50% 70%, rgba(232, 101, 26, 0) 25%, rgba(80, 10, 0, 0.7) 100%)',
          '--dt-tint-opacity': '0.10',
          '--dt-mascot-shadow': 'drop-shadow(0 4px 10px rgba(0,0,0,0.6)) drop-shadow(0 0 18px rgba(196,60,44,0.25))',
        },
        mascot: {
          idle: '/images/mascot/animated/got-dragonstone-idle.webp',
          poses: { idle: '/images/mascot/animated/got-dragonstone-idle.webp' },
          animations: [
            { id: 'got-dragon-ember', label: 'Flame Puff', strip: '/images/mascot/animated/got-dragon-ember-strip.webp', audio: '/audio/mascot/got-dragon-ember.mp3', frames: 9, fps: 5 },
          ],
          alt: 'Obsidian dragon hatchling',
          size: 124,
        },
      },
    },
    // Top-level vars = north region vars for initial load before seasonal cycle kicks in
    vars: {
      '--dt-bg': '#0d1b2a',
      '--dt-surface': 'rgba(26, 58, 92, 0.85)',
      '--dt-surface-secondary': 'rgba(33, 72, 110, 0.88)',
      '--dt-surface-tertiary': 'rgba(40, 86, 128, 0.90)',
      '--dt-surface-deep': 'rgba(13, 27, 42, 0.95)',
      '--dt-surface-input': 'rgba(74, 158, 218, 0.08)',
      '--dt-text': '#e8edf2',
      '--dt-text-muted': '#8ba4b8',
      '--dt-accent': '#4a9eda',
      '--dt-accent-hover': '#6bb8e8',
      '--dt-accent-dim': 'rgba(74, 158, 218, 0.5)',
      '--dt-accent-soft': 'rgba(74, 158, 218, 0.08)',
      '--dt-accent-soft-2': 'rgba(74, 158, 218, 0.12)',
      '--dt-accent-border': 'rgba(74, 158, 218, 0.2)',
      '--dt-accent-border-strong': 'rgba(74, 158, 218, 0.35)',
      '--dt-accent-border-dim': 'rgba(74, 158, 218, 0.1)',
      '--dt-accent-glow': 'rgba(74, 158, 218, 0.3)',
      '--dt-accent-glow-soft': 'rgba(74, 158, 218, 0.08)',
      '--dt-accent-70': 'rgba(74, 158, 218, 0.7)',
      '--dt-accent-45': 'rgba(74, 158, 218, 0.45)',
      '--dt-accent-30': 'rgba(74, 158, 218, 0.3)',
      '--dt-accent-20': 'rgba(74, 158, 218, 0.2)',
      '--dt-accent-03': 'rgba(74, 158, 218, 0.03)',
      '--dt-titlebar-bg': 'linear-gradient(180deg, rgba(26, 58, 92, 0.95) 0%, rgba(13, 27, 42, 0.97) 100%)',
      '--dt-titlebar-shadow': 'inset 0 1px 0 rgba(74, 158, 218, 0.1)',
      '--dt-titlebar-border': 'rgba(74, 158, 218, 0.2)',
      '--dt-taskbar-bg': 'linear-gradient(180deg, rgba(13, 27, 42, 0.92) 0%, rgba(8, 16, 28, 0.96) 100%)',
      '--dt-taskbar-border': 'rgba(74, 158, 218, 0.15)',
      '--dt-scrollbar-thumb': 'rgba(74, 158, 218, 0.25)',
      '--dt-scrollbar-thumb-hover': 'rgba(74, 158, 218, 0.4)',
      '--dt-scrollbar-track': 'rgba(74, 158, 218, 0.04)',
      '--dt-wallpaper-dot': 'rgba(74, 158, 218, 0.04)',
      '--dt-scanline-color': 'rgba(74, 158, 218, 0.01)',
      '--dt-context-bg': 'rgba(13, 27, 42, 0.97)',
      '--dt-shadow-focused': '0 2px 4px rgba(0,0,0,0.5), 0 8px 24px rgba(0,0,0,0.7), 0 0 0 1px rgba(74,158,218,0.2)',
      '--dt-shadow-unfocused': '0 2px 4px rgba(0,0,0,0.4), 0 8px 16px rgba(0,0,0,0.5), 0 0 0 1px rgba(74,158,218,0.1)',
      '--dt-window-blur': 'blur(12px) saturate(1.1)',
      '--dt-wallpaper-gradient': 'radial-gradient(ellipse at 30% 40%, rgba(74, 158, 218, 0.15) 0%, transparent 50%), radial-gradient(ellipse at 70% 70%, rgba(168, 196, 216, 0.08) 0%, transparent 40%)',
      '--dt-wallpaper-gradient-size': '100% 100%, 100% 100%',
      '--dt-icon-text-shadow': '0 1px 3px rgba(0,0,0,0.8)',
      '--dt-tint-color': 'linear-gradient(180deg, rgba(120, 180, 230, 0.6) 0%, rgba(40, 80, 140, 0.8) 100%)',
      '--dt-tint-opacity': '0.08',
      '--dt-mascot-shadow': 'drop-shadow(0 4px 8px rgba(0,0,0,0.5)) drop-shadow(0 0 16px rgba(74,158,218,0.18))',
    },
    mascot: {
      idle: '/images/mascot/animated/got-north-idle.webp',
      poses: { idle: '/images/mascot/animated/got-north-idle.webp' },
      animations: [
        { id: 'got-north-howl', label: 'Winter Howl', strip: '/images/mascot/animated/got-north-howl-strip.webp', audio: '/audio/mascot/got-north-howl.mp3', frames: 9, fps: 5 },
      ],
      alt: 'Ghost — direwolf of Winterfell',
      size: 124,
    },
  },
];

/**
 * Apply a world to the desktop canvas element.
 * Merges BASE_THEME_VARS with the world's delta vars, sets CSS properties,
 * and manages the world CSS class on the canvas.
 *
 * @param {HTMLElement} canvasEl - The .desktop-canvas DOM element
 * @param {string|null} worldId - The world id to apply, or null to clear
 * @param {string|null} regionId - Optional region id for worlds with regions (e.g. 'got')
 */
export function applyWorld(canvasEl, worldId, regionId = null) {
  // Remove any existing world-* classes
  const toRemove = [...canvasEl.classList].filter(c => c.startsWith('world-'));
  toRemove.forEach(c => canvasEl.classList.remove(c));

  if (!worldId) return;

  const world = WORLDS.find(w => w.id === worldId);
  if (!world) return;

  // Determine which vars to use
  let vars = world.vars;
  if (world.regions && regionId) {
    const region = world.regions[regionId];
    if (region) vars = region.vars;
  } else if (world.regions && world.defaultRegion) {
    const region = world.regions[world.defaultRegion];
    if (region) vars = region.vars;
  }

  // Apply color vars (same merge pattern as applyTheme)
  const merged = { ...BASE_THEME_VARS, ...vars };
  Object.entries(merged).forEach(([prop, value]) => {
    canvasEl.style.setProperty(prop, value);
  });

  // Apply world CSS class for structural effects
  if (world.worldClass) {
    canvasEl.classList.add(world.worldClass);
  }
}

/**
 * Apply a world with a fade transition on the desktop canvas.
 * Shared utility used by WorldPicker and WorldSwitcherPopup.
 *
 * @param {string} worldId - The world id to apply
 * @param {Function|null} onComplete - Optional callback after transition completes
 */
export function applyWorldWithTransition(worldId, onComplete = null) {
  const canvas = document.querySelector('.desktop-canvas');
  if (!canvas) return;

  canvas.style.transition = 'opacity 200ms ease';
  canvas.style.opacity = '0';

  setTimeout(() => {
    if (worldId) {
      applyWorld(canvas, worldId);
      localStorage.setItem(WORLD_STORAGE_KEY, worldId);
      localStorage.removeItem('portfolio_theme');
    } else {
      applyWorld(canvas, null);
      localStorage.removeItem(WORLD_STORAGE_KEY);
    }
    canvas.style.opacity = '1';
    window.dispatchEvent(new CustomEvent('worldchange', { detail: { worldId } }));
    if (onComplete) onComplete();
  }, 200);
}
