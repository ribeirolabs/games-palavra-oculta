const messages = {
  hint: "Clique na carta ou digite o número",
};

declare module "../../engine/types" {
  interface Messages {
    "wire-card-steal": typeof messages;
  }
}

export default messages;
