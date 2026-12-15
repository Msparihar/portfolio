import { create } from 'zustand';

// Non-persistent UI flag kept for legacy components; old localStorage
// `portfolio_website_mode` values are intentionally ignored so Blue Horizon
// remains the default and on-demand Ghibli OS launches are never overridden.
export const useUiStore = create((set) => ({
  websiteMode: false,
  toggleWebsiteMode: () => set((s) => ({ websiteMode: !s.websiteMode })),
  setWebsiteMode: (val) => set({ websiteMode: Boolean(val) }),
}));
