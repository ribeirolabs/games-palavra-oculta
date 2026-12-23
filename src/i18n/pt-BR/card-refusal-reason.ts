const messages = {
  block: "Todos já foram bloqueados",
  toll: "Ninguém mais está na rodada",
  pressure: "Todos já estão sob Pressão",
  "card-steal": "Nenhuma carta para roubar",
  onlyAway: "Quem sobrou está ausente",
};

declare module "../../engine/types" {
  interface Messages {
    "card-refusal-reason": typeof messages;
  }
}

export default messages;
