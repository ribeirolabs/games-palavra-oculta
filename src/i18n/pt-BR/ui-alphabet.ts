const messages = {
  group: "Letras",
  call: "Pedir a letra {letter}",
  guess: "Colocar a letra {letter} no chute",
  callAdmin: "Letra {letter}",
  unused: "{letter}",
  correct: "{letter}: certa",
  wrong: "{letter}: errada",
  banned: "{letter}: proibida",
  removed: "{letter}: eliminada",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-alphabet": typeof messages;
  }
}

export default messages;
