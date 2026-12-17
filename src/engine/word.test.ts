import { describe, expect, it } from "vitest";
import { fold, letterAt, letterCount, positionsOf } from "./word";

describe("letter count", () => {
  it('counts 11 letters in "pão de queijo"', () => {
    expect(letterCount("pão de queijo")).toBe(11);
  });

  it("does not count a hyphen", () => {
    expect(letterCount("guarda-chuva")).toBe(11);
  });

  it("counts a word typed with combining accents the same", () => {
    expect(letterCount("pão")).toBe(3);
    expect(letterCount("pão")).toBe(3);
  });
});

describe("accent folding", () => {
  it("removes accents and upper-cases", () => {
    expect(fold("Pão de Queijo")).toBe("PAO DE QUEIJO");
    expect(fold("Maçã")).toBe("MACA");
  });

  it("gives the folded letter at a position, and null for a space or hyphen", () => {
    expect(letterAt("pão de queijo", 1)).toBe("A");
    expect(letterAt("pão de queijo", 3)).toBeNull();
    expect(letterAt("guarda-chuva", 6)).toBeNull();
  });

  it("gives null outside the word", () => {
    expect(letterAt("pão", 9)).toBeNull();
  });
});

describe("positions a letter reveals", () => {
  it("A reveals Á, Â and Ã", () => {
    expect(positionsOf("pá lâmpada lã", "A")).toEqual([1, 4, 7, 9, 12]);
  });

  it("C reveals Ç", () => {
    expect(positionsOf("maçã", "C")).toEqual([2]);
    expect(positionsOf("maçã", "A")).toEqual([1, 3]);
  });

  it("E and O reveal their accented forms", () => {
    expect(positionsOf("você", "O")).toEqual([1]);
    expect(positionsOf("você", "E")).toEqual([3]);
  });

  it("ignores case", () => {
    expect(positionsOf("Pão", "P")).toEqual([0]);
  });

  it("gives nothing for a letter not in the word", () => {
    expect(positionsOf("pão", "Z")).toEqual([]);
  });
});
