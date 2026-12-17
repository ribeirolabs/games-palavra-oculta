const messages = {
  gameOver: "Fim de jogo",
  winner: "{name} venceu!",
  winners: "{names} venceram!",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-podium": typeof messages;
  }
}

export default messages;
