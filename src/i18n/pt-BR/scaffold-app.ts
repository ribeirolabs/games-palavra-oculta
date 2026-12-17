const messages = {
  startup: "Palavra Oculta",
  lobby: "Lobby",
  single: "Tela única",
  admin: "Painel do host",
  tv: "TV",
  play: "Jogar",
};

declare module "../../engine/types" {
  interface Messages {
    "scaffold-app": typeof messages;
  }
}

export default messages;
