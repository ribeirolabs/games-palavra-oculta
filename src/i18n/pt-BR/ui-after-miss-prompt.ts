const messages = {
  missedLetter: "{name} errou a letra {letter}",
  missedGuess: "{name} errou o chute",
  missed: "{name} errou",
  ask: "Quer usar a {card}?",
  use: "Usar {card}",
  secondChanceDetail: "{name} continua a vez",
  decline: "Não usar",
  declineDetail: "A vez passa para {name}",
  declineDetailNoName: "A vez passa",
  turnPaused: "vez em pausa",
  region: "Pausa depois de um erro",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-after-miss-prompt": typeof messages;
  }
}

export default messages;
