const messages = {
  animals: "Animal",
  food: "Comida",
  places: "Lugar",
  objects: "Objeto",
  jobs: "Profissão",
  sports: "Esporte",
  moviesTv: "Filme e TV",
  expressions: "Expressão brasileira",
};

declare module "../../engine/types" {
  interface Messages {
    categories: typeof messages;
  }
}

export default messages;
