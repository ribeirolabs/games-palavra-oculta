const messages = {
  ask: "{name}, quer comprar uma carta?",
  // "Você tem" is followed by the bold `pointsN` or `pointsOne`.
  points: "Você tem",
  pointsN: "{n} pontos",
  pointsOne: "1 ponto",

  buy: "Comprar {option}",
  price: "−{n}",
  cost: "Custa {n} pontos",
  costOne: "Custa 1 ponto",
  keeps: "fica com",
  short: "Falta {n}",
  skip: "Pular",
  empty: "Vaga vazia",

  fullHand: "Mão cheia",
  fullHandHint: "Se comprar, uma carta sai",
  whichLeaves: "Qual carta sai?",
  onlyIfBuy: "Ela só sai se você comprar",
  discard: "Tirar {card} da mão",
  back: "Voltar",

  bought: "{name} comprou uma {option}",
  toHand: "Vai para a mão",
  toHandRound: "e já vale na rodada {round}.",
  toHandFaceDown: "Vai virada para a mão",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-shop": typeof messages;
  }
}

export default messages;
