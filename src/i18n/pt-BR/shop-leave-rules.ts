const messages = {
  nobodyCanBuy: "Ninguém tem pontos para comprar",
  roundStarts: "A rodada vai começar",
  continue: "Continuar",
};

declare module "../../engine/types" {
  interface Messages {
    "shop-leave-rules": typeof messages;
  }
}

export default messages;
