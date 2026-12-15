"use client";

import { useCallback, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import MobilePortfolio from '@/components/mobile/MobilePortfolio';
import {
  MOBILE_QUERY,
  URL_CHANGE_EVENT,
  parseOsRoute,
  notifyRouteChange,
} from '@/lib/analyticsClient';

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
    notifyRouteChange();
  }, []);

  const exitOs = useCallback(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.delete('os');
    url.searchParams.delete('app');
    url.hash = '';
    window.history.pushState({ mode: 'portfolio' }, '', url);
    notifyRouteChange();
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
