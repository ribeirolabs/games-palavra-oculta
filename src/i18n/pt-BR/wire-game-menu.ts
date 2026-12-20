const messages = {
  runsAfter: "Ao fechar, o jogo continua",
  pausedAfter: "Ao fechar, o jogo fica pausado",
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
