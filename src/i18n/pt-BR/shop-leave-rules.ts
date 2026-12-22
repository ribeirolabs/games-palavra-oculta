// ponytail: a stub so anim-shop-skip builds before shop-leave-rules merges.
// That task owns this file: take its version at the merge, and rename the keys
// in `anim-shop-skip.tsx` if its names differ.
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
