"use client";

import Desktop from "./Desktop";

export default function DesktopExperience({
  githubData,
  initialWorld = "ghibli",
  initialApp = null,
  onExitOs,
}) {
  return (
    <Desktop
      githubData={githubData}
      initialWorld={initialWorld}
      initialApp={initialApp}
      onExitOs={onExitOs}
    />
  );
}
