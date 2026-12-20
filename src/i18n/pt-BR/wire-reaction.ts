const messages = {
  title: "Desvio para quem?",
  subtitle: "{name} se defendeu: {card} vai para outro jogador",
  hint: "Clique no jogador",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-reaction": typeof messages;
  }
}

export default messages;
