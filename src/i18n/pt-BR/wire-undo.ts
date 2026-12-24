// The nouns name what Desfazer would undo: "Desfazer letra", "Desfazer · compra".
const messages = {
  undo: "Desfazer",
  undoWhat: "Desfazer {what}",
  callLetter: "letra",
  guessWord: "chute",
  judgeGuess: "chute",
  passTurn: "passar a vez",
  playCard: "carta jogada",
  chooseTarget: "ataque",
  playDefense: "defesa",
  letAttackThrough: "deixar passar",
  declineAfterMiss: "recusa da carta",
  resolveIncomingCard: "descarte",
  shopChoose: "escolha na loja",
  shopBuy: "compra",
  shopSkip: "pulo na loja",
  shopContinue: "fim da compra",
  startRound: "rodada nova",
  nextRound: "rodada nova",
  podium: "pódio",
  endGame: "fim de jogo",
  playerLeaves: "saída de jogador",
  playerJoins: "entrada de jogador",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-undo": typeof messages;
  }
}

export default messages;
