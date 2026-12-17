const messages = {
  nextRound: "Próxima rodada",
  toPodium: "Ver o pódio",
};

declare module "../../engine/types" {
  interface Messages {
    "screen-single": typeof messages;
  }
}

export default messages;
