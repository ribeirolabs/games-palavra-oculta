import { describe, expect, it } from "vitest";
import { makeState } from "../fixtures";
import { offerAfterMiss } from "./afterMiss";

describe("after-miss check", () => {
  it("offers nothing yet", () => {
    expect(offerAfterMiss(makeState(), "ana", { now: 0, seed: 1 })).toBeNull();
  });
});
