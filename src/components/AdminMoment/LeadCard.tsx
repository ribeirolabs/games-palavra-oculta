import type { ReactNode } from "react";

import { Card, type CardFace } from "../Card/Card";
import { lead } from "./variants";

/** The card a moment is about, at the left of its body, with whose it is under it. */
export function LeadCard({
  card,
  onOpen,
  children,
}: {
  card: CardFace;
  /** A click opens the card's details. */
  onOpen?: () => void;
  /** The line under it. A long name wraps inside the card's width. */
  children?: ReactNode;
}) {
  const s = lead();
  return (
    <div className={s.root()}>
      <Card card={card} onClick={onOpen} className={s.card()} />
      {children && <div className={s.caption()}>{children}</div>}
    </div>
  );
}
