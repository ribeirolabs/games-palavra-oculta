const messages = {
  question: "Qual letra?",
  choose: "Escolha uma letra",
  hint: "Clique na letra ou digite",
  title: "Letra proibida: qual letra?",
  adminHint: "Clique numa letra livre",
  until: "Ninguém pede a letra por uma volta",
  ban: "Proibir a letra {letter}",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-card-letter": typeof messages;
  }
}

export default messages;
