const messages = {
  earned: "{name} ganhou uma carta",
  streak: "Completou a sequência",
  prize: "Achou a estrela",
  lastPlace: "Carta do último lugar",
  /** Start, shop, capture and steal never wait for a full-hand choice. */
  other: "",
  ask: "Qual carta sai?",
  fullHand: "{name} já tem três cartas",
  discard: "Tirar {card} da mão",
  refuse: "Recusar a carta nova",
  region: "Carta nova",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-incoming-card": typeof messages;
  }
}

export default messages;
