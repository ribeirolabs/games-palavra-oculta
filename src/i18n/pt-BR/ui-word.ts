const messages = {
  board: "Palavra",
  hidden: "Posição {n}, escondida",
  revealed: "Posição {n}: {letter}",
  prize: "Posição premiada",
  prizeRevealed: "Era a posição premiada",
  hostRevealed: "{letter}, na mesa",
  hostHidden: "{letter}, escondida",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-word": typeof messages;
  }
}

export default messages;
