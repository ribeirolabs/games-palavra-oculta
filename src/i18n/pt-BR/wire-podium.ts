const messages = {
  playAgain: "Jogar de novo",
  backToLobby: "Voltar ao lobby",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-podium": typeof messages;
  }
}

export default messages;
