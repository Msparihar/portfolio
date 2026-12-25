export function SttGoMark({ size = 22, className }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 22 22"
      fill="none"
      aria-hidden="true"
    >
      <rect width="22" height="22" rx="5.5" fill="#3478F6" />
      <rect x="3" y="9" width="2" height="4" rx="1" fill="#FFFFFF" />
      <rect x="6.5" y="5.5" width="2" height="11" rx="1" fill="#FFFFFF" />
      <rect x="10" y="3" width="2" height="16" rx="1" fill="#FFFFFF" />
      <rect x="13.5" y="6.5" width="2" height="9" rx="1" fill="#FFFFFF" />
      <rect x="17" y="8.5" width="2" height="5" rx="1" fill="#FFFFFF" />
    </svg>
  );
}

export function NovelReaderMark({ size = 22, className }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 22 22"
      fill="none"
      aria-hidden="true"
    >
      <rect width="22" height="22" rx="5.5" fill="#8156E9" />
      <path
        d="M3 5.5C5.67 4.5 8.08 4.83 10.25 6.5V17C8.08 15.33 5.67 15 3 16V5.5ZM19 5.5C16.33 4.5 13.92 4.83 11.75 6.5V17C13.92 15.33 16.33 15 19 16V5.5Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function ReddiChatMark({ size = 22, className }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 22 22"
      fill="none"
      aria-hidden="true"
    >
      <rect width="22" height="22" rx="5.5" fill="#FA6229" />
      <path
        d="M4 9C4 6.33 5.33 5 8 5H14C16.67 5 18 6.33 18 9V12C18 14.67 16.67 16 14 16H10L6 19V15.6C4.67 15.13 4 13.93 4 12V9Z"
        fill="#FFFFFF"
      />
      <circle cx="8.5" cy="10.5" r="1.4" fill="#FA6229" />
      <circle cx="13.5" cy="10.5" r="1.4" fill="#FA6229" />
    </svg>
  );
}

export function ProjectMark({ name, size = 22, className }) {
  if (name === 'STT-Go') return <SttGoMark size={size} className={className} />;
  if (name === 'NovelRaven' || name === 'Novel Reader') return <NovelReaderMark size={size} className={className} />;
  if (name === 'ReddiChat') return <ReddiChatMark size={size} className={className} />;
  return null;
}

export function AppearanceIcon({ theme = 'dark', className }) {
  if (theme === 'light') {
    return (
      <svg
        className={className}
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M15.75 11.65A5.9 5.9 0 0 1 8.35 4.25a6.05 6.05 0 1 0 7.4 7.4Z"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      className={className}
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="3.5" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="18.05" cy="10.05" r="0.95" fill="currentColor" />
      <circle cx="15.7" cy="15.7" r="0.95" fill="currentColor" />
      <circle cx="10.05" cy="18.05" r="0.95" fill="currentColor" />
      <circle cx="4.4" cy="15.7" r="0.95" fill="currentColor" />
      <circle cx="2.05" cy="10.05" r="0.95" fill="currentColor" />
      <circle cx="4.4" cy="4.4" r="0.95" fill="currentColor" />
      <circle cx="10.05" cy="2.05" r="0.95" fill="currentColor" />
      <circle cx="15.7" cy="4.4" r="0.95" fill="currentColor" />
    </svg>
  );
}

export function DiagArrow({ size = 16, className }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4.67 4.67H11.33V11.33"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4.67 11.33L11.33 4.67"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
