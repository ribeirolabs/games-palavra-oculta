const messages = {
  close: "Fechar",
  keepNew: "Guardar a carta nova",
  switchLater: "Troca de tela no meio da partida chega em breve",
};

declare module "../../engine/types" {
  interface Messages {
    "single-fallbacks": typeof messages;
  }
}

export default messages;
