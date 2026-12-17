const messages = {
  name: "Palavra Oculta",
  top: "Palavra",
  bottom: "Oculta",
  play: "Jogar",
  soon: "Já vai começar",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-startup": typeof messages;
  }
}

export default messages;
