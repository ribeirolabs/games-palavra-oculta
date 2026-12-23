const messages = {
  title: "Mais opções",
  startingCards: "Cartas no início do jogo",
  prices: "Preços da loja",
  defense: "Defesa",
  common: "Comum",
  uncommon: "Incomum",
  rare: "Rara",
  priceLabel: "Preço: {option}",
  streak: "Cartas por sequência: acertos seguidos",
  decrease: "Diminuir",
  increase: "Aumentar",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-lobby-more-options": typeof messages;
  }
}

export default messages;
