const messages = {
  title: "Jogadores",
  count: "{n} de {max}",
  add: "Adicionar jogador",
  drag: "Arrastar {name}",
  name: "Nome do jogador {n}",
  remove: "Remover {name}",
  blank: "Nome vazio",
  taken: "Nome repetido",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-lobby-players": typeof messages;
  }
}

export default messages;
