const messages = {
  gameOver: "O jogo acabou",
  splitBodyTvOpen: "Aqui aparece a palavra",
  switch: "Trocar",
  switchAnyway: "Trocar assim mesmo",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-game-menu": typeof messages;
  }
}

export default messages;
