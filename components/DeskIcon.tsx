import type { CSSProperties } from "react";

const paths = {
  search: "M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  view_list: "M3 5h2m3 0h13M3 12h2m3 0h13M3 19h2m3 0h13",
  grid_view: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  arrow_forward: "M3 12h17m-7-7 7 7-7 7",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
  delete: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  close: "M5 5l14 14M19 5 5 19",
  visibility: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  psychology: "M3 18h3l3-12 5 14 3-10h4",
  csv: "M3 4h18v16H3zM3 9h18M9 9v11",
  open_in_new: "M13 3h8v8m0-8L11 13M9 5H4v15h15v-6",
  analytics: "M4 3v17h17M8 16v-4m5 4V8m5 8V5",
};

export function DeskIcon({ name, style }: { name: keyof typeof paths; style?: CSSProperties }) {
  return <svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={style}><path d={paths[name]} /></svg>;
}
