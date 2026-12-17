const messages = {
  hint: "Dica:",
  round: "Rodada",
  roundOf: "de {rounds}",
  target: "Meta:",
  points: "pontos",
  worth: "Palavra vale",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-round-info": typeof messages;
  }
}

export default messages;
