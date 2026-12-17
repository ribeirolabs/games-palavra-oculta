const messages = {
  defaultName: "Jogador {n}",
  starts: "{name} começa",
  needPlayers: "Adicione pelo menos {n} jogadores",
  start: "Começar",
};

declare module "../../engine/types" {
  interface Messages {
    "screen-lobby": typeof messages;
  }
}

export default messages;
