const messages = {
  hint: "Clique no jogador ou digite o número",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-card-target": typeof messages;
  }
}

export default messages;
