import type { CardId, ShopOption } from "../../engine/types";
import { backArt, cardArt, hatch, questionMark, rareFrame } from "./art";

interface ArtProps {
  className?: string;
}

export function CardArt({ card, className }: ArtProps & { card: CardId }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 80 80"
      fill="currentColor"
      className={className}
    >
      {cardArt[card]}
    </svg>
  );
}

export function CardBackArt({
  back,
  className,
}: ArtProps & { back: ShopOption }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 80 80"
      fill="currentColor"
      className={className}
    >
      {backArt[back]}
    </svg>
  );
}

/** Set its opacity on the caller: the design uses 30 % on defense, 20 % on the others. */
export function CardHatch({ className }: ArtProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 172 238"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      className={className}
    >
      {hatch}
    </svg>
  );
}

export function RareFrame({ className }: ArtProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 172 238"
      fill="currentColor"
      className={className}
    >
      {rareFrame}
    </svg>
  );
}

export function QuestionMark({ className }: ArtProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 155"
      fill="currentColor"
      className={className}
    >
      {questionMark}
    </svg>
  );
}
