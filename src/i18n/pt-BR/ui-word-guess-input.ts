const messages = {
  input: "Chute: digite as letras que faltam",
  typed: "Posição {n}: {letter}, no chute",
  caret: "Posição {n}, próxima letra",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-word-guess-input": typeof messages;
  }
}

export default messages;
