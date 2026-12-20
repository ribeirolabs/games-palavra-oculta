const messages = {
  cutsIn: "{name} fura a fila",
  unavailable: "{name}: Fura-fila indisponível na pausa",
  guessingTab: "Está chutando",
  isGuessing: "{name} está chutando",
  canCutIn: "{name} pode usar Fura-fila",
  whoCutIn: "Quem chutou com Fura-fila?",
  untilFirstLetter: "Até a primeira letra ou carta de {name}",
  untilGuessOrPass: "Até {name} jogar carta, chutar ou passar",
  backWhenResumed: "Volta quando o jogo continuar",
  guessed: "{name} chutou",
  missHint: "Se errar, a vez de {name} continua",
  turnPaused: "Vez de {name} em pausa",
  backAfterGuess: "Volta depois do chute",
  guessedWord: "{name} chutou a palavra",
  rowPaused: "Em pausa",
  rowGuessing: "Chuta agora",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-cut-in": typeof messages;
  }
}

export default messages;
