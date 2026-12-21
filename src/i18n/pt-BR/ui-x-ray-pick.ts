const messages = {
  // Any card's pick
  uses: "usa {card}",
  stopped: "parado",
  // X-Ray's
  question: "Qual posição?",
  title: "{card}: qual posição?",
  hint: "Clique numa letra escondida na palavra acima",
  effect: "A letra aparece em toda a palavra",
  points: "Repetida: 1 ponto por posição. Uma vez só: nada",
  starLabel: "Estrela",
  starRule: "Se revelar a estrela, a carta dela se perde",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-x-ray-pick": typeof messages;
  }
}

export default messages;
