// Paths from tv-round and player-away. All take their color from `currentColor`.

/** The wrong-letter counter: an "A" letter card. */
export function LetterIcon({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-3 -3 86 86"
      className={`block flex-none fill-current ${className}`}
    >
      <path
        fillRule="evenodd"
        d="M21 3h38a9 9 0 0 1 9 9v56a9 9 0 0 1 -9 9h-38a9 9 0 0 1 -9 -9v-56a9 9 0 0 1 9 -9zM33 19L47 19L61 61L49 61L46.06 52.18L33.94 52.18L31 61L19 61zM40 34L43.4 44.2L36.6 44.2z"
      />
    </svg>
  );
}

/** The word-guess counter: an "ABC" speech bubble. */
export function GuessIcon({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-3.68 9 87.36 62"
      className={`block flex-none fill-current ${className}`}
    >
      <path
        fillRule="evenodd"
        d="M11 11H69A8 8 0 0 1 77 19V50A8 8 0 0 1 69 58H34L19 70.500V58H11A8 8 0 0 1 3 50V19A8 8 0 0 1 11 11zM15.45 20.5 L22.35 20.5 L29.65 48.5 L23.53 48.5 L22.07 42.9 L15.73 42.9 L14.27 48.5 L8.15 48.5 zM18.9 30.74 L20.83 38.13 L16.97 38.13 zM33.25 20.5 H43.43 A6.72 6.72 0 0 1 50.15 27.22 V31.14 L49.05 34.5 L50.75 37.86 V41.78 A6.72 6.72 0 0 1 44.03 48.5 H33.25 zM39.25 25.8 H41.93 A2.22 2.22 0 0 1 44.15 28.02 V29.63 A2.22 2.22 0 0 1 41.93 31.85 H39.25 zM39.25 37.15 H42.53 A2.22 2.22 0 0 1 44.75 39.37 V40.98 A2.22 2.22 0 0 1 42.53 43.2 H39.25 zM71.85 30.86 V28.2 A7.7 7.7 0 0 0 64.15 20.5 H62.05 A7.7 7.7 0 0 0 54.35 28.2 V40.8 A7.7 7.7 0 0 0 62.05 48.5 H64.15 A7.7 7.7 0 0 0 71.85 40.8 V38.14 H65.85 V40.3 A2.9 2.9 0 0 1 62.95 43.2 H63.25 A2.9 2.9 0 0 1 60.35 40.3 V28.7 A2.9 2.9 0 0 1 63.25 25.8 H62.95 A2.9 2.9 0 0 1 65.85 28.7 V30.86 z"
      />
    </svg>
  );
}

/** An away player: an empty chair, seen from the front. */
export function AwayIcon({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 80 80"
      className={`block flex-none fill-current ${className}`}
    >
      <path d="M24 4h32a6 6 0 0 1 6 6v30H18V10a6 6 0 0 1 6-6zM14 44h52a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5v-6a5 5 0 0 1 5-5zM16 60h10v16H16zM54 60h10v16H54z" />
    </svg>
  );
}
