const messages = {
  hint: "Clique no jogador ou digite o número",
  title: "{card} em quem?",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-card-target": typeof messages;
  }
}

export default messages;
