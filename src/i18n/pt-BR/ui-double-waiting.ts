const messages = {
  badge: "Dobro esperando: ×{times}",
  waiting: "Esperando",
  letterWorth: "Letra vale",
  hint: "Dobro vale na próxima letra ou palavra",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-double-waiting": typeof messages;
  }
}

export default messages;
