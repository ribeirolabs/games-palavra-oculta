const messages = {
  choose: "Escolha uma posição",
  hint: "Clique numa letra escondida",
  gamePaused: "Jogo pausado",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-card-position": typeof messages;
  }
}

export default messages;
