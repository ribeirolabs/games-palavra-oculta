import type { CardId, HeldCard, Player, RoundState } from "../engine/types";
import { makePlayer } from ".";

const up = (card: CardId, roundsLeft: number | null = null): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

/** The longest content of the admin's moments: eight long names. */
export const longNames = {
  nina: "Maria Eduarda Albuquerque",
  davi: "João Pedro de Oliveira Santos",
  bia: "Ana Carolina Vasconcelos de Albuquerque",
  leo: "Guilherme Henrique Figueiredo",
  rui: "Maria Fernanda Cavalcanti",
  caio: "Pedro Henrique Wanderley",
  lia: "Luiz Felipe Nascimento",
  teo: "Teresa Cristina Guimarães",
} as const;

/** The longest phrase in the list, with the star at its end. */
export const longRound: Partial<RoundState> = {
  word: "água mole em pedra dura",
  category: "expressions",
  revealed: [0, 3, 17, 22],
  called: ["A", "S"],
  prizePosition: 22,
};

/**
 * Eight players with long names and full hands, in turn order from `nina`,
 * who holds `card` beside a face-down Shield. No one else holds Cut In.
 */
export function crowd(card: CardId): Player[] {
  return Object.entries(longNames).map(([id, name], i) =>
    makePlayer(id, {
      name,
      score: 117 - i,
      roundPoints: 12,
      streak: 2,
      hand:
        id === "nina"
          ? [up(card), up("remove-3-letters", 1), down("shield")]
          : [up("toll", 2), up("remove-1-letter"), down("shield")],
    }),
  );
}
