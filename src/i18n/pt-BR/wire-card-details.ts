const messages = {
  close: "Fechar",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-card-details": typeof messages;
  }
}

export default messages;
