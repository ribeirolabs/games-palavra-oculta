import type { Letter, LetterState, PublicCard } from "../../engine/types";
import { Alphabet } from "../Alphabet/Alphabet";
import { footer } from "./variants";

export interface StageFooterProps {
  letters: Record<Letter, LetterState>;
  /** The current player's hand; up to 3, empty slots stay visible. */
  hand: PublicCard[];
  /** Single screen: unused letters become buttons. */
  onLetter?: (letter: Letter) => void;
  /** Opens a card's details. */
  onCardClick?: (index: number) => void;
  /** Faded while another moment takes the focus, e.g. typing a guess. */
  dimmed?: boolean;
}

/** The bottom of the stage: the alphabet, a gold diagonal and the hand's three slots. */
export function StageFooter({ letters, onLetter, dimmed }: StageFooterProps) {
  const s = footer({ dimmed });

  return (
    <div className={s.root()}>
      <div className={s.edge()} />
      <div className={s.gold()} />
      <div className={s.inner()} />
      <div className={s.wood()}>
        <div className={s.band()} />
      </div>
      <div className={s.alphabet()}>
        <Alphabet letters={letters} size="stage" onLetter={onLetter} />
      </div>
      <div className={s.scrim()} />
    </div>
  );
}
