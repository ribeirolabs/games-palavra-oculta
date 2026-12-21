import { describe, expect, it } from "vitest";

import { POINTS_IN, POINTS_WAVE, pointsGap } from "./anim-tile-points.timing";

describe("the wave of the points on the closed tiles", () => {
  it("0.04 s apart on up to five tiles", () => {
    expect(pointsGap(1)).toBe(0.04);
    expect(pointsGap(5)).toBeCloseTo(0.04);
  });

  it("closer on more, so the last one ends at 0.4 s", () => {
    for (const tiles of [6, 20])
      expect(pointsGap(tiles) * (tiles - 1) + POINTS_IN).toBeCloseTo(
        POINTS_WAVE,
      );
  });
});
