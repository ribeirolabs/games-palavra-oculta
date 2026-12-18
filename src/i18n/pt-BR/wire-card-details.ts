const messages = {
  close: "Fechar",
  onTv: "{card} na TV",
  ownerPaused: "Carta de {name}. O tempo da vez está parado",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-card-details": typeof messages;
  }
}

export default messages;
