import type { ReactNode } from 'react'

const paths: Record<string, ReactNode> = {
  home: (
    <>
      <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
      <path d="M9 21v-7h6v7" />
    </>
  ),
  gem: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 7h8M8 11h1m6 0h1m-8 4h1m6 0h1m-8 3h1m6 0h1" />
    </>
  ),
  vocab: (
    <>
      <path d="M12 5v16M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2z" />
    </>
  ),
  syn: (
    <>
      <path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4" />
    </>
  ),
  cards: (
    <>
      <rect x="6" y="6" width="14" height="15" rx="2" />
      <path d="M4 17V5a2 2 0 0 1 2-2h11M10 11h6m-6 4h4" />
    </>
  ),
  mistakes: (
    <>
      <path d="M3 11a9 9 0 1 1 2 7M3 5v6h6" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  progress: (
    <>
      <path d="M3 20h18M6 16v-4m6 4V8m6 8V4" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M10 3h4l.7 2.5 2 .9 2.4-1 2 3.5-1.8 1.7v2.8l1.8 1.7-2 3.5-2.4-1-2 .9L14 21h-4l-.7-2.5-2-.9-2.4 1-2-3.5 1.8-1.7v-2.8L2.9 9l2-3.5 2.4 1 2-.9z" />
    </>
  ),
  bolt: <path d="m13 2-9 12h7l-1 8 10-12h-7z" />,
  timed: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M9 2h6m-3 3V2m0 7v4l3 2m4-8 2-2" />
    </>
  ),
  mixed: (
    <>
      <path d="M3 6h3c4 0 6 12 11 12h4m-3-3 3 3-3 3M3 18h3c1.5 0 2.8-1.5 4-4m4-4c1-2.5 2-4 3-4h4m-3-3 3 3-3 3" />
    </>
  ),
  custom: (
    <>
      <path d="M4 7h16M4 12h16M4 17h16" />
      <circle cx="9" cy="7" r="2" fill="var(--surface)" />
      <circle cx="15" cy="12" r="2" fill="var(--surface)" />
      <circle cx="10" cy="17" r="2" fill="var(--surface)" />
    </>
  ),
  arrow: <path d="M20 12H4m6-6-6 6 6 6" />,
  back: <path d="M4 12h16m-6-6 6 6-6 6" />,
  chevron: <path d="m15 6-6 6 6 6" />,
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  flame: <path d="M12 22c-4 0-7-3-7-7 0-3 2-5 4-7 0 3 1 4 2 4 2-3 2-6 1-10 4 3 7 7 7 12 0 5-3 8-7 8z" />,
  check: <path d="m5 12 4 4L19 6" />,
  cross: <path d="m6 6 12 12M18 6 6 18" />,
  bookmark: <path d="M6 4h12v17l-6-4-6 4z" />,
  moon: <path d="M20 15A8.5 8.5 0 0 1 9 4 8.5 8.5 0 1 0 20 15z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
    </>
  ),
  spark: (
    <>
      <path d="M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10Z" />
    </>
  ),
  list: (
    <>
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
    </>
  ),
  download: <path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4" />,
  upload: <path d="M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4" />,
  keyboard: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M6 9h.01m4 0h.01m4 0h.01m4 0h.01M6 13h.01m12 0h.01M9 15h6" />
    </>
  ),
}

export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name] ?? paths.spark}
    </svg>
  )
}
