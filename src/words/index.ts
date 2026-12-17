import type { Messages } from "../engine/types";

export interface WordEntry {
  word: string;
  category: keyof Messages["categories"];
}

// Sample list until words-pt-br, not an answer to Q5.
export const words: WordEntry[] = [
  { word: "jacaré", category: "animals" },
  { word: "beija-flor", category: "animals" },
  { word: "tucano", category: "animals" },
  { word: "camaleão", category: "animals" },
  { word: "onça", category: "animals" },
  { word: "pão de queijo", category: "food" },
  { word: "açaí", category: "food" },
  { word: "feijoada", category: "food" },
  { word: "maçã", category: "food" },
  { word: "brigadeiro", category: "food" },
];
