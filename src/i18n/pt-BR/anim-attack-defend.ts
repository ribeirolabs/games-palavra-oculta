// Each verb follows the target's name, drawn on the line above it.
const messages = {
  hit: "não se defendeu!",
  shielded: "se defendeu!",
  cancelled: "Ataque anulado",
  captured: "capturou!",
  keeps: "Fica com a carta",
};

declare module "../../engine/types" {
  interface Messages {
    "anim-attack-defend": typeof messages;
  }
}

export default messages;
