// The nouns name what Desfazer would undo, as in wire-undo.
const messages = {
  playerAway: "ausência de jogador",
  playerBack: "volta de jogador",
};

declare module "../../engine/types" {
  interface Messages {
    "sit-out-types": typeof messages;
  }
}

export default messages;
