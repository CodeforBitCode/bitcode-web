export function ProjectPreview({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 120 84" fill="currentColor" aria-hidden="true">
      {index === 0 ? (
        <>
          <circle cx="24" cy="25" r="11" />
          <rect x="44" y="17" width="56" height="5" rx="2" />
          <rect x="44" y="28" width="36" height="4" rx="2" opacity=".5" />
          {[14, 47, 80].map((x) => (
            <rect
              key={x}
              x={x}
              y="48"
              width="26"
              height="22"
              rx="4"
              opacity=".35"
            />
          ))}
        </>
      ) : index === 1 ? (
        <>
          <rect x="13" y="12" width="94" height="6" rx="3" opacity=".2" />
          <rect x="13" y="12" width="65" height="6" rx="3" />
          {[30, 55].map((y) => (
            <rect
              key={y}
              x="13"
              y={y}
              width="94"
              height="18"
              rx="4"
              opacity=".18"
            />
          ))}
          <path
            d="M24 39l3 3 6-7M45 39h42M45 64h32"
            stroke="currentColor"
            strokeWidth="3"
          />
        </>
      ) : (
        Array.from({ length: 5 }, (_, row) =>
          Array.from({ length: row + 1 }, (_, col) => (
            <rect
              key={col}
              x={55 + 14 * col - 7 * row}
              y={9 + 14 * row}
              width="10"
              height="10"
              rx="2"
              opacity={1 - 0.13 * row}
            />
          )),
        )
      )}
    </svg>
  );
}
