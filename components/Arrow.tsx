export default function Arrow({ direction = "right" }: {
  direction?: "right" | "left" | "up-right" | "down" | "up";
}) {
  const angle = { right: 0, left: 180, "up-right": -45, down: 90, up: -90 };
  return (
    <svg data-arrow={direction} width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 12h16m-7-7 7 7-7 7" transform={`rotate(${angle[direction]} 12 12)`}
        stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
