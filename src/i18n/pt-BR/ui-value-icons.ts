const messages = {
  double: "Dobro valendo: ×{times}",
  bet: "Tudo ou nada valendo: ×{times}",
  betClosed: "Tudo ou nada: vale normal",
  betBadge: "Tudo ou nada ativo: ×{times}",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-value-icons": typeof messages;
  }
}

export default messages;
