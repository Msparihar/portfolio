"use client";

import { useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import MobilePortfolio from '@/components/mobile/MobilePortfolio';

const mobileQuery = '(max-width: 767px), (max-width: 1023px) and (hover: none) and (pointer: coarse)';
const DesktopExperience = dynamic(() => import('./DesktopExperience'), { ssr: false });
function subscribe(callback) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}
const getSnapshot = () => window.matchMedia(mobileQuery).matches;
const getServerSnapshot = () => null;

export default function DesktopPage({ githubData }) {
  const mobile = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (mobile === null) return null;
  return mobile ? <MobilePortfolio /> : <DesktopExperience githubData={githubData} />;
}
