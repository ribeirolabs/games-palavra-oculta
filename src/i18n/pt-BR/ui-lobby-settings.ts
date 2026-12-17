const messages = {
  title: "Partida",
  gameEnd: "Fim do jogo",
  rounds: "Rodadas",
  points: "Pontos",
  endless: "Sem limite",
  roundsLabel: "Número de rodadas",
  pointsLabel: "Pontos para vencer",
  turnTime: "Tempo por vez",
  seconds: "{n} s",
  screen: "Tela",
  single: "Uma tela",
  split: "Notebook e TV",
  tvConnected: "TV conectada",
  tvNotConnected: "TV não conectada",
  openTv: "Abrir na TV",
  wrongGuesses: "Chutes errados por rodada",
  wrongLetters: "Letras erradas por rodada",
  noLimit: "Sem limite",
  hints: "Dica da categoria",
  shop: "Loja de cartas",
  on: "Ligada",
  off: "Desligada",
  decrease: "Diminuir",
  increase: "Aumentar",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-lobby-settings": typeof messages;
  }
}

export default messages;
