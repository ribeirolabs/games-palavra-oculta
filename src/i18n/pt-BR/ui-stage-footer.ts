const messages = {
  hand: "Cartas da vez",
  empty: "Vaga vazia",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-stage-footer": typeof messages;
  }
}

export default messages;
