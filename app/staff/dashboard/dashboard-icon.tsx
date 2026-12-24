const paths = {
  upload:"M12 16V3 M7 8l5-5 5 5 M4 14v6h16v-6",
  dashboard:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  staff:"M14 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M16 4a4 4 0 0 1 0 7 M17 15q5 0 5 6",
  account:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M5 19q7-9 14 0",
  search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6",
  camera:"M2 7h5l2-3h6l2 3h5v13H2z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  clinic:"M3 6h18v15H3z M9 6V3h6v3 M9 13h6 M12 10v6",
  logout:"M10 3H3v18h7 M9 12h12 M16 7l5 5-5 5",
};
export default function Icon({name}:{name:keyof typeof paths}) {
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]}/>
  </svg>;
}
