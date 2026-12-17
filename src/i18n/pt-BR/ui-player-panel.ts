const messages = {
  wrongLetters: "Letras erradas restantes: {left} de {max}",
  guesses: "Chutes restantes: {left} de {max}",
  roundPoints: "Pontos desta vez",
  current: "Joga agora",
  next: "Próximo",
  out: "Fora da rodada",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-player-panel": typeof messages;
  }
}

export default messages;
