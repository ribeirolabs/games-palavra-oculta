const messages = {
  cutsIn: "{name} fura a fila",
  unavailable: "{name}: Fura-fila indisponível na pausa",
  playsPressure: "{name} joga Pressão",
  pressureUnavailable: "{name}: Pressão indisponível na pausa",
  cutInLine: "Furou a fila",
  pressureLine: "Jogou Pressão",
  guessingTab: "Está chutando",
  isGuessing: "{name} está chutando",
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
