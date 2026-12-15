"use client";

import { useCallback, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import MobilePortfolio from '@/components/mobile/MobilePortfolio';

const MOBILE_QUERY = '(max-width: 767px), (max-width: 1023px) and (hover: none) and (pointer: coarse)';
const URL_CHANGE_EVENT = 'portfolio-url-change';

const VALID_WORLDS = new Set(['ghibli', 'elden-ring', 'got']);
const FALSY_OS_VALUES = new Set(['0', 'false', 'off', 'no']);

// Desktop OS app IDs that do not map to a Blue Horizon view.
const OS_ONLY_APPS = new Set([
  'terminal',
  'filemanager',
  'logviewer',
  'mail',
  'browser',
  'gallery',
  'trash',
  'journal',
  'codex',
  'whisperwell',
]);

// All OS app IDs supported when ?os=... is explicitly set.
const ALL_OS_APPS = new Set([...OS_ONLY_APPS, 'about', 'resume']);

const DesktopExperience = dynamic(() => import('./DesktopExperience'), { ssr: false });

function subscribeMobile(callback) {
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}
const getMobileSnapshot = () => window.matchMedia(MOBILE_QUERY).matches;
const getMobileServerSnapshot = () => true;

function subscribeSearch(callback) {
  window.addEventListener('popstate', callback);
  window.addEventListener(URL_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(URL_CHANGE_EVENT, callback);
  };
}
const getSearchSnapshot = () => window.location.search;
const getSearchServerSnapshot = () => '';

function parseOsRoute(search) {
  if (!search) return { active: false, world: 'ghibli', app: null };
  const params = new URLSearchParams(search);
  const hasOs = params.has('os');
  const rawOs = (params.get('os') || '').trim().toLowerCase();
  const rawApp = (params.get('app') || '').trim().toLowerCase();

  if (hasOs && !FALSY_OS_VALUES.has(rawOs)) {
    return {
      active: true,
      world: VALID_WORLDS.has(rawOs) ? rawOs : 'ghibli',
      app: rawApp && ALL_OS_APPS.has(rawApp) ? rawApp : null,
    };
  }

  if (rawApp && OS_ONLY_APPS.has(rawApp)) {
    return {
      active: true,
      world: 'ghibli',
      app: rawApp,
    };
  }

  return { active: false, world: 'ghibli', app: null };
}

export default function DesktopPage({ githubData }) {
  const mobile = useSyncExternalStore(subscribeMobile, getMobileSnapshot, getMobileServerSnapshot);
  const search = useSyncExternalStore(subscribeSearch, getSearchSnapshot, getSearchServerSnapshot);
  const osRoute = parseOsRoute(search);

  const launchOs = useCallback(() => {
    if (typeof window === 'undefined' || window.matchMedia(MOBILE_QUERY).matches) return;
    const url = new URL(window.location.href);
    url.searchParams.set('os', 'ghibli');
    url.searchParams.delete('app');
    url.hash = '';
    window.history.pushState({ mode: 'os', world: 'ghibli' }, '', url);
    window.dispatchEvent(new Event(URL_CHANGE_EVENT));
  }, []);

  const exitOs = useCallback(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.delete('os');
    url.searchParams.delete('app');
    url.hash = '';
    window.history.pushState({ mode: 'portfolio' }, '', url);
    window.dispatchEvent(new Event(URL_CHANGE_EVENT));
  }, []);

  if (!mobile && osRoute.active) {
    return (
      <DesktopExperience
        githubData={githubData}
        initialWorld={osRoute.world}
        initialApp={osRoute.app}
        onExitOs={exitOs}
      />
    );
  }

  return <MobilePortfolio onLaunchOs={mobile ? undefined : launchOs} />;
}
