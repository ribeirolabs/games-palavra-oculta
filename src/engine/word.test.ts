import { describe, expect, it } from "vitest";
import {
  fold,
  hiddenAboveLimit,
  hiddenCount,
  letterAt,
  letterCount,
  mask,
  positionsOf,
} from "./word";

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

describe("masking", () => {
  it("shows spaces from the start and hides every letter", () => {
    const tiles = mask("pão de queijo", []);
    expect(tiles).toHaveLength(13);
    tiles.forEach((tile, i) =>
      expect(tile).toBe(i === 3 || i === 6 ? " " : null),
    );
  });

  it("shows hyphens from the start", () => {
    const tiles = mask("guarda-chuva", []);
    tiles.forEach((tile, i) => expect(tile).toBe(i === 6 ? "-" : null));
  });

  it("keeps the accent on a revealed letter", () => {
    expect(mask("pão", [1])).toEqual([null, "ã", null]);
  });
});

describe("hidden letters and the limit", () => {
  const limit = 0.5;

  it("counts the letters not revealed", () => {
    expect(hiddenCount("pão de queijo", [0, 1, 2])).toBe(8);
  });

  it("does not count spaces as hidden", () => {
    expect(hiddenCount("pão de queijo", [])).toBe(11);
  });

  it("exactly half hidden is not more than half", () => {
    expect(hiddenAboveLimit("chocolates", [0, 1, 2, 3, 4], limit)).toBe(false);
  });

  it("one more hidden than half is more than half", () => {
    expect(hiddenAboveLimit("chocolates", [0, 1, 2, 3], limit)).toBe(true);
  });

  it("with an odd count, 6 of 11 hidden is more than half and 5 is not", () => {
    expect(hiddenAboveLimit("pão de queijo", [0, 1, 2, 4, 5], limit)).toBe(
      true,
    );
    expect(hiddenAboveLimit("pão de queijo", [0, 1, 2, 4, 5, 7], limit)).toBe(
      false,
    );
  });
});
