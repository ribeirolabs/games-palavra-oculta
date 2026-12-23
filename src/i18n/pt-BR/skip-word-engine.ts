const messages = {
  /** What Desfazer would undo, as in wire-undo. */
  skipWord: "pular palavra",
  /** Under "Ninguém acertou" on the round end. */
  skippedDetail: "A palavra foi pulada. Os pontos das letras continuam valendo",
};

declare module "../../engine/types" {
  interface Messages {
    "skip-word-engine": typeof messages;
  }
}

export default messages;
