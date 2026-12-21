const messages = {
  showWord: "Ver a palavra (só você)",
  hideWord: "Esconder a palavra",
  cardOnTv: "Carta na TV",
  buyingNow: "Compra agora",
};

declare module "../../engine/types" {
  interface Messages {
    "screen-admin": typeof messages;
  }
}

export default messages;
