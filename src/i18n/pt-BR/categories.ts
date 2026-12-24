const messages = {
  animals: "Animal",
  food: "Comida ou bebida",
  places: "Lugar",
  objects: "Objeto",
  jobs: "Profissão",
  sports: "Mundo do esporte",
  moviesTv: "Filme e TV",
  expressions: "Expressão brasileira",
};

declare module "../../engine/types" {
  interface Messages {
    categories: typeof messages;
  }
}

export default messages;
