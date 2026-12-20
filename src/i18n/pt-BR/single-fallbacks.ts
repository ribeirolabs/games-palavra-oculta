const messages = {
  close: "Fechar",
  keepNew: "Guardar a carta nova",
  playAgain: "Jogar de novo",
  backToLobby: "Voltar ao lobby",
};

declare module "../../engine/types" {
  interface Messages {
    "single-fallbacks": typeof messages;
  }
}

export default messages;
