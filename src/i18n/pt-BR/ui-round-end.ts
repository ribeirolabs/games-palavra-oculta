const messages = {
  round: "Rodada {round}",
  guessed: "{name} acertou a palavra!",
  /** When the guesser has left the game. */
  guessedNoName: "Acertaram a palavra!",
  completed: "Palavra completa!",
  completedDetail: "{name} achou a última letra. Desta vez, sem bônus",
  /** When who found the last letter is unknown or has left the game. */
  completedDetailNoName: "Desta vez, sem bônus",
  nobody: "Ninguém acertou",
  nobodyDetail: "Todos ficaram de fora. Os pontos das letras continuam valendo",
  nextRound: "Rodada {round} já vem",
  podiumNext: "Agora, o pódio",
  lastPlace: "{name} está em último e ganha uma carta",
  lastPlaceTie: "{names} estão em último e ganham uma carta cada",
  freeCard: "Ganha uma carta",
  up: "Subiu {n}",
  down: "Desceu {n}",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-round-end": typeof messages;
  }
}

export default messages;
