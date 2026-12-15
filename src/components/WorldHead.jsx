"use client";

import { useEffect, useRef } from 'react';
import { getCurrentWorldId, getWorldPageTitle, createWorldChangeListener } from '@/config/worldContent';

export default function WorldHead({ worldId }) {
  const originalTitleRef = useRef(null);

  useEffect(() => {
    originalTitleRef.current = document.title;
    return () => {
      if (originalTitleRef.current) {
        document.title = originalTitleRef.current;
      }
    };
  }, []);

  useEffect(() => {
    if (worldId !== undefined) {
      document.title = getWorldPageTitle(worldId);
      return;
    }

    const update = (activeWorldId) => {
      document.title = getWorldPageTitle(activeWorldId);
    };

    update(getCurrentWorldId());
    return createWorldChangeListener(update);
  }, [worldId]);

  return null;
}
