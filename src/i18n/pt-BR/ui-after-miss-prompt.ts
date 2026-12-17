const messages = {
  missedLetter: "{name} errou a letra {letter}",
  missedGuess: "{name} errou o chute",
  missed: "{name} errou",
  askOne: "Quer usar a {card}?",
  askBoth: "Quer usar uma carta?",
  use: "Usar {card}",
  secondChanceDetail: "{name} continua a vez",
  bannedLetterDetail: "Escolhe uma letra para proibir",
  decline: "Não usar",
  declineDetail: "A vez passa para {name}",
  declineDetailNoName: "A vez passa",
  turnPaused: "vez em pausa",
  keyEsc: "Esc",
  region: "Pausa depois de um erro",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-after-miss-prompt": typeof messages;
  }
}

export default messages;
