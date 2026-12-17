const messages = {
  wrongLetters: "Letras erradas restantes: {left} de {max}",
  guesses: "Chutes restantes: {left} de {max}",
  roundPoints: "Pontos desta vez: +{n}",
  current: "Joga agora",
  next: "Próximo",
  out: "Fora da rodada",
  answering: "Responde agora",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-player-panel": typeof messages;
  }
}

export default messages;
