const messages = {
  half: "Metade da palavra já aberta",
  active: "Já tem um valendo",
  noPoints: "Sem pontos nesta rodada",
};

declare module "../../engine/types" {
  interface Messages {
    "all-or-nothing-closed": typeof messages;
  }
}

export default messages;
