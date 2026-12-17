// Samples until words-pt-br, not an answer to Q2.
const messages = {
  animals: "Animais",
  food: "Comidas",
};

declare module "../../engine/types" {
  interface Messages {
    categories: typeof messages;
  }
}

export default messages;
