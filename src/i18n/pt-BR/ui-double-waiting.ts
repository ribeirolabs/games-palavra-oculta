const messages = {
  badge: "Dobro ativo: ×{times}",
  waiting: "Valendo",
  letterWorth: "Letra vale",
  hint: "Dobro vale até o fim da vez",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-double-waiting": typeof messages;
  }
}

export default messages;
