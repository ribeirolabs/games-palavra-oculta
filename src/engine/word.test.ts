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

describe("accents don't matter, whatever the input", () => {
  it("every Portuguese accented vowel and Ç folds to its plain letter", () => {
    expect(fold("áâãàéêíóôõúüç")).toBe("AAAAEEIOOOUUC");
    expect(fold("ÁÂÃÀÉÊÍÓÔÕÚÜÇ")).toBe("AAAAEEIOOOUUC");
  });

  it("calling a letter reveals every accented form of it", () => {
    const word = "café pêssego índio avô pões açúcar pingüim";
    expect(positionsOf(word, "E").map((i) => word[i])).toEqual([
      "é",
      "ê",
      "e",
      "e",
    ]);
    expect(positionsOf(word, "I").map((i) => word[i])).toEqual([
      "í",
      "i",
      "i",
      "i",
    ]);
    expect(positionsOf(word, "O").map((i) => word[i])).toEqual([
      "o",
      "o",
      "ô",
      "õ",
    ]);
    expect(positionsOf(word, "U").map((i) => word[i])).toEqual(["ú", "ü"]);
    expect(positionsOf(word, "C").map((i) => word[i])).toEqual(["c", "ç", "c"]);
  });

  it("an upper-case word reveals the same positions as a lower-case one", () => {
    expect(positionsOf("PÃO DE QUEIJO", "A")).toEqual(
      positionsOf("pão de queijo", "A"),
    );
    expect(mask("PÃO", [1])).toEqual([null, "Ã", null]);
  });

  it("a word typed with combining accents has the same positions and tiles", () => {
    const nfd = "maçã de açúcar".normalize("NFD");
    const nfc = "maçã de açúcar".normalize("NFC");
    expect(letterCount(nfd)).toBe(letterCount(nfc));
    for (const letter of ["A", "C", "U", "M"] as const) {
      expect(positionsOf(nfd, letter)).toEqual(positionsOf(nfc, letter));
    }
    expect(mask(nfd, [2, 3])).toEqual(mask(nfc, [2, 3]));
    expect(mask(nfd, [2, 3])[3]).toBe("ã");
  });

  it("a typed guess matches whatever its case and accents", () => {
    expect(fold("PAO DE QUEIJO")).toBe(fold("pão de queijo"));
    expect(fold("pão de queijo".normalize("NFD"))).toBe(fold("Pao de Queijo"));
  });
});

describe("spaces and hyphens in phrases", () => {
  it("double spaces and edge hyphens are shown and not counted", () => {
    expect(letterCount("pão  de")).toBe(5);
    expect(letterCount("-ão-")).toBe(2);
    expect(mask("-ão-", [])).toEqual(["-", null, null, "-"]);
    expect(mask("a  b", [])).toEqual([null, " ", " ", null]);
  });

  it("a phrase with both a space and a hyphen counts only its letters", () => {
    expect(letterCount("bem-te-vi de asa")).toBe(12);
  });
});

describe("one-letter words and the extremes of the board", () => {
  it("a one-letter word has one letter and one tile", () => {
    expect(letterCount("é")).toBe(1);
    expect(positionsOf("é", "E")).toEqual([0]);
    expect(mask("é", [])).toEqual([null]);
    expect(mask("é", [0])).toEqual(["é"]);
  });

  it("with every letter revealed the board shows the word and nothing is hidden", () => {
    const word = "pão de queijo";
    const all = [0, 1, 2, 4, 5, 7, 8, 9, 10, 11, 12];
    expect(mask(word, all).join("")).toBe(word);
    expect(hiddenCount(word, all)).toBe(0);
    expect(hiddenAboveLimit(word, all, 0.5)).toBe(false);
  });

  it("with no letter revealed every letter is hidden and more than half is hidden", () => {
    expect(hiddenCount("guarda-chuva", [])).toBe(11);
    expect(hiddenAboveLimit("guarda-chuva", [], 0.5)).toBe(true);
  });

  it("revealing a space does not change the hidden count", () => {
    expect(hiddenCount("pão de queijo", [3, 6])).toBe(11);
  });
});

describe("more than half hidden at small and odd lengths", () => {
  const limit = 0.5;

  it("a one-letter word hidden is more than half, revealed is not", () => {
    expect(hiddenAboveLimit("é", [], limit)).toBe(true);
    expect(hiddenAboveLimit("é", [0], limit)).toBe(false);
  });

  it("a two-letter word with one hidden is exactly half, not more", () => {
    expect(hiddenAboveLimit("pé", [0], limit)).toBe(false);
    expect(hiddenAboveLimit("pé", [], limit)).toBe(true);
  });

  it("a three-letter word: 2 hidden is more than half, 1 is not", () => {
    expect(hiddenAboveLimit("pão", [0], limit)).toBe(true);
    expect(hiddenAboveLimit("pão", [0, 1], limit)).toBe(false);
  });

  it("spaces and hyphens don't count toward the half", () => {
    // 4 letters, so 2 hidden is exactly half.
    expect(hiddenAboveLimit("-pé-pé-", [1, 4], limit)).toBe(false);
    expect(hiddenAboveLimit("-pé-pé-", [1], limit)).toBe(true);
  });

  it("a word typed with combining accents hits the half at the same place", () => {
    const nfd = "maçã".normalize("NFD");
    expect(hiddenAboveLimit(nfd, [0, 1], limit)).toBe(false);
    expect(hiddenAboveLimit(nfd, [0], limit)).toBe(true);
  });
});
