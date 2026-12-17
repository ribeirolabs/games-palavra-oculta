const messages = {
  defaultName: "Jogador {n}",
  starts: "{name} começa",
  needPlayers: "Adicione pelo menos {n} jogadores",
  start: "Começar",
  splitTitle: "Só o host olha o notebook",
  splitBody: "Aqui aparece a palavra. A TV ainda não está aberta",
  openTv: "Abrir TV",
  startAnyway: "Começar assim mesmo",
  back: "Voltar",
};

declare module "../../engine/types" {
  interface Messages {
    "screen-lobby": typeof messages;
  }
}

export default messages;
