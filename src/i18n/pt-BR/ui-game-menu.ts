const messages = {
  title: "Partida",
  close: "Fechar",
  keyEsc: "Esc",
  peek: "Ver a palavra",
  players: "Jogadores",
  current: "Joga agora",
  remove: "Tirar",
  removeLabel: "Tirar {name}",
  removeAsk: "Tirar {name} do jogo?",
  back: "Voltar",
  add: "Adicionar jogador",
  addConfirm: "Adicionar",
  namePlaceholder: "Nome do jogador",
  nameTaken: "Já tem alguém com esse nome",
  addNote: "Entra na próxima rodada",
  addMidRound: "Só no fim da rodada",
  addShop: "Não durante as compras",
  addCard: "Só depois de Continuar",
  addFull: "Já são {max} jogadores",
  toSplit: "Jogar com notebook e TV",
  toSingle: "Jogar em uma tela só",
  end: "Encerrar jogo e ver o pódio",
  endAsk: "Encerrar o jogo agora?",
  endConfirm: "Encerrar",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-game-menu": typeof messages;
  }
}

export default messages;
