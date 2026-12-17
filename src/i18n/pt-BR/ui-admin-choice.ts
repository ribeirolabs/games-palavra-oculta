const messages = {
  // The defense countdown.
  willDefend: "{name} vai se defender?",
  played: "{from} jogou {card} em {target}",
  reversed: "{by} devolveu o ataque para {target}",
  deflected: "{by} desviou o ataque para {target}",
  attackOf: "Ataque de {name}",
  letThrough: "Deixar passar",

  // The shop.
  shopTitle: "Loja antes da rodada {n}",
  shopHint: "A palavra nova aparece quando todos decidirem",
  wantsToBuy: "{name} quer comprar?",
  hasPoints: "Tem {n} pontos",
  hasOnePoint: "Tem 1 ponto",
  priceKeeps: "−{price}, fica com {left}",
  fullHandHint: "Mão cheia: ela só sai se a compra for feita",
  leaves: "Sai {card}",
  swapFor: "Troca pela {option}",

  // The full-hand choice for an earned card.
  fullHandTitle: "Qual carta sai?",
  keepsNew: "Fica com {card}",
  keepHand: "Fica com a mão",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-admin-choice": typeof messages;
  }
}

export default messages;
