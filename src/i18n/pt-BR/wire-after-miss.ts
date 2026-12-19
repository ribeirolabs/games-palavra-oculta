const messages = {
  use: "Usar",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-after-miss": typeof messages;
  }
}

export default messages;
