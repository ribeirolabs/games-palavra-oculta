const messages = {
  question: "Qual letra?",
  choose: "Escolha uma letra",
  hint: "Clique na letra ou digite",
  title: "Letra proibida: qual letra?",
  adminHint: "Clique numa letra livre",
  until: "Ninguém mais pede a letra até quando seria a vez de {name}",
  ban: "Proibir a letra {letter}",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-card-letter": typeof messages;
  }
}

export default messages;
