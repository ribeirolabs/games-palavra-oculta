const messages = {
  turnOf: "Vez de {name}",
  whatDid: "O que {name} fez?",
  timeUp: "Acabou o tempo",
  pause: "Pausar",
  resume: "Continuar",
  pass: "Passar a vez",
  letters: "Pediu uma letra",
  legendCorrect: "certa",
  legendWrong: "errada",
  legendBanned: "proibida",
  guess: "Chutou a palavra",
  worth: "Vale {n}",
  correct: "Acertou",
  wrong: "Errou",
  type: "Digitar a palavra",
  cards: "Jogou uma carta",
  play: "Jogar",
  playCard: "Jogar {card}",
  faceDown: "Virada",
  cardsHint: "Clique na carta para mostrar na TV",
  noCards: "{name} não tem cartas",
  keySpace: "Espaço",
  keyCorrect: "Shift + Enter",
  keyWrong: "Shift + ⌫",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-admin-turn-controls": typeof messages;
  }
}

export default messages;
