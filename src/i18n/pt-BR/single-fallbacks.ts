const messages = {
  close: "Fechar",
  keepNew: "Guardar a carta nova",
};

declare module "../../engine/types" {
  interface Messages {
    "single-fallbacks": typeof messages;
  }
}

export default messages;
