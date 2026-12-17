import { describe, expect, it } from "vitest";
import { cleanName, nameIsFree, nameKey } from "./names";

describe("names", () => {
  it("case, accents and spaces don't count", () => {
    expect(nameKey("analu")).toBe(nameKey("Ana Lu"));
    expect(nameKey("Aná Lu")).toBe(nameKey("Ana Lu"));
  });

  it("a cedilla doesn't count", () => {
    expect(nameKey("Conceição")).toBe(nameKey("conceicao"));
  });

  it("any whitespace counts as a space", () => {
    expect(nameKey("Ana\tLu")).toBe(nameKey("analu"));
    expect(nameKey("Ana Lu")).toBe(nameKey("analu"));
  });

  it("a hyphen still counts", () => {
    expect(nameKey("Ana-Lu")).not.toBe(nameKey("Ana Lu"));
  });

  it("a name is saved with its ends trimmed and repeated spaces squeezed", () => {
    expect(cleanName(" Ana   Lu ")).toBe("Ana Lu");
  });

  it("a blank name is never free", () => {
    for (const name of ["", "   ", "\t"]) {
      expect(nameIsFree([], name)).toBe(false);
    }
  });

  it("a player may keep their own name", () => {
    const players = [{ id: "p1", name: "Ana" }];
    expect(nameIsFree(players, "ana", "p1")).toBe(true);
    expect(nameIsFree(players, "ana")).toBe(false);
  });

  it("invisible format characters don't count and are never saved", () => {
    expect(nameKey("Ana\u200bLu")).toBe(nameKey("analu"));
    expect(nameKey("A\u200dna\u2060Lu\ufeff")).toBe(nameKey("analu"));
    expect(cleanName("\u200bAna\u200c Lu\u200b")).toBe("Ana Lu");
    expect(nameIsFree([], "\u200b\u200d")).toBe(false);
    expect(nameIsFree([], " \u200b ")).toBe(false);
  });
});
