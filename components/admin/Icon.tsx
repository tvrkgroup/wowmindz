const paths = {
  overview: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  inbox: "M3 13l3-9h12l3 9v7H3z M3 13h5l2 3h4l2-3h5",
  projects: "M3 8V5h7l2 3h9v12H3z M3 8h9",
  blogPosts: "M12 5H4v15h15v-8 M10 14l1-4 8-8 3 3-8 8z",
  newsPosts: "M6 19V4h15v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9h3 M10 8h7M10 12h7M10 16h4",
  events: "M4 5h16v16H4z M8 3v4M16 3v4M4 10h16M8 14h2M14 14h2M8 17h2",
  files: "M3 3h18v18H3z M3 17l5-5 4 4 4-5 5 6 M11 8a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0",
  branding: "M12 2l10 5.5L12 13 2 7.5z M2 12l10 5.5L22 12M2 16.5L12 22l10-5.5",
  theme: "M12 3a9 9 0 1 0 0 18c4 0 1-3 2-5s7 1 7-5a9 9 0 0 0-9-8 M7 12h.5M10 8h.5M15 8h.5M17 12h.5",
  pages: "M4 3h12l4 4v14H4z M15 3v5h5M8 12h8M8 16h6",
  settings: "M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  logout: "M10 4H4v16h6M9 12h12m-5-5 5 5-5 5",
  external: "M6 18 18 6M7 6h11v11",
  down: "m6 9 6 6 6-6",
  right: "m9 6 6 6-6 6",
  back: "M20 12H4m7-7-7 7 7 7",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  check: "m4 12 5 5L20 6",
  eye: "M2 12q10-15 20 0-10 15-20 0z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  hide: "M3 3l18 18M9 5q7-3 13 7l-3 4M6 7l-4 5q6 10 14 6",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2",
  upload: "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
  refresh: "M20 5v6h-6M4 19v-6h6 M20 11a8 8 0 0 0-15-3M4 13a8 8 0 0 0 15 3",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
  copy: "M9 9h12v12H9z M15 6V3H3v12h3",
  bold: "M6 4h7a4 4 0 0 1 0 8H6zm0 8h8a4 4 0 0 1 0 8H6z",
  italic: "M10 4h9M5 20h9M14 4l-5 16",
  list: "M4 6h.5M4 12h.5M4 18h.5M9 6h11M9 12h11M9 18h11",
  globe: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18",
};

export type IconName = keyof typeof paths;

export default function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={name === "bold" ? 3 : 1.75} strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

export function StudioMark() {
  return (
    <div className="wm-mark">
      <img width="38" height="34" src="/assets/branding/logo.svg" alt="" />
      <strong>WowMindz</strong>
    </div>
  );
}
