const messages = {
  dialog: "Detalhes da carta",
  owner: "Carta de {name}",
  expiresIn: "Expira em {n} rodadas",
  expiresThisRound: "Expira no fim desta rodada",
  close: "Fechar na TV",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-card-details": typeof messages;
  }
}

export default messages;
