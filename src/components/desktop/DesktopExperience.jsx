"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useUiStore } from "@/store/uiStore";
import Desktop from "./Desktop";

const WebsiteMode = dynamic(() => import("@/components/website/WebsiteMode"), {
  ssr: false,
});

export default function DesktopExperience({ githubData }) {
  const [initialApp] = useState(() => typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('app'));
  const websiteMode = useUiStore((s) => s.websiteMode);

  if (websiteMode) {
    return <WebsiteMode />;
  }

  return <Desktop githubData={githubData} initialApp={initialApp} />;
}
