const messages = {
  title: "Palavras do jogo",
  subtitle: "Confira antes de começar",
  firstWords: "Primeiras {n} palavras",
  nextDrawn: "As próximas são sorteadas durante o jogo",
  onlyYou: "Só você vê as palavras",
  list: "Palavras da partida",
  swap: "Sortear",
  swapLabel: "Sortear outra no lugar de {word}",
  edit: "Editar",
  editLabel: "Editar {word}",
  wordLabel: "Palavra da rodada {n}",
  category: "Categoria",
  cancel: "Cancelar",
  save: "Salvar",
  empty: "Escreva uma palavra",
  characters: "Use só letras, espaços e hífens",
  listed: "Essa palavra já está na lista",
  more: "Ver mais {n} palavras",
  back: "Voltar",
  start: "Começar jogo",
};

declare module "../../engine/types" {
  interface Messages {
    "check-words": typeof messages;
  }
}

export default messages;
