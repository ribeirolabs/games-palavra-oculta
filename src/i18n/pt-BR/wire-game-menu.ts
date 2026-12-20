const messages = {
  gameOver: "O jogo acabou",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-game-menu": typeof messages;
  }
}

export default messages;
