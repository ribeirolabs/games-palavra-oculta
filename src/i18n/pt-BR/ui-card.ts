const messages = {
  roundsLeft: "{left} de {total} rodadas restantes",
  "back.common": "Verso da carta comum",
  "back.uncommon": "Verso da carta incomum",
  "back.rare": "Verso da carta rara",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-card": typeof messages;
  }
}

export default messages;
