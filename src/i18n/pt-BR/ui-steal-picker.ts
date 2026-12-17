const messages = {
  region: "Escolha da carta roubada",
  steals: "rouba",
  which: "Qual carta de {name}?",
  take: "Pegar {card}",
  faceDown: "Virada",
  held: "{name} já tem",
  nothing: "{name} não tem carta para roubar",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-steal-picker": typeof messages;
  }
}

export default messages;
