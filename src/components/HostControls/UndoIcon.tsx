import type { SVGProps } from "react";

/** Desfazer's arrow. */
export function UndoIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        d="M9 3L3 9l6 6M4 9h10a6 6 0 0 1 0 12H8"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      />
    </svg>
  );
}
