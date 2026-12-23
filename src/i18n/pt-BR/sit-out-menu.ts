const messages = {
  present: "Presente: {name}",
  away: "Ausente",
  twoLeft: "Pelo menos 2 jogadores presentes",
  cutIn: "Não durante o Fura-fila",
  // After the player's name, which is cut when it is long.
  card: "tem carta esperando",
};

declare module "../../engine/types" {
  interface Messages {
    "sit-out-menu": typeof messages;
  }
}

export default messages;
