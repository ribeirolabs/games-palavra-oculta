const messages = {
  guessWord: "Chutar a palavra",
  cards: "Cartas",
  pause: "Pausar",
  resume: "Continuar",
  passTurn: "Passar a vez",
  timeUp: "Acabou o tempo de {name}",
  guessing: "{name} chuta",
  lettersLeft: "Faltam {n} letras",
  oneLetterLeft: "Falta 1 letra",
  ready: "Pronto para conferir",
  check: "Conferir",
  erase: "Apagar",
  cancel: "Cancelar",
  noLetters: "{name} não pode mais pedir letras",
  noLettersHint: "Chute a palavra ou passe a vez",
  paused: "O tempo está parado",
  menu: "Menu da partida",
  keyEnter: "Enter",
  keySpace: "Espaço",
  keyEsc: "Esc",
  keyPass: "Shift →",
  keyErase: "⌫",
  keyUndo: "Ctrl Z",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-host-controls": typeof messages;
  }
}

export default messages;
