import { expect } from "storybook/test";

/**
 * For viewport stories: checks the first zoomed element under `root` (the
 * board `useFit` sizes) against its parent (the area). `bands` says where
 * stone may show: nowhere, left and right, or above and below. 1 px of slack.
 */
export async function expectFit(root: Element, bands: "none" | "x" | "y") {
  const board = root.querySelector('[style*="zoom"]');
  const area = board?.parentElement;
  await expect(area).toBeTruthy();
  const b = board!.getBoundingClientRect();
  const a = area!.getBoundingClientRect();
  const inside = (r: DOMRect, box: DOMRect) =>
    r.left >= box.left - 1 &&
    r.top >= box.top - 1 &&
    r.right <= box.right + 1 &&
    r.bottom <= box.bottom + 1;
  const near = (x: number, y: number) => Math.abs(x - y) <= 1;

  await expect(inside(b, a)).toBe(true);
  const sameWidth = near(b.width, a.width);
  const sameHeight = near(b.height, a.height);
  if (bands === "none")
    await expect([sameWidth, sameHeight]).toEqual([true, true]);
  if (bands === "x")
    await expect([sameWidth, sameHeight]).toEqual([false, true]);
  if (bands === "y")
    await expect([sameWidth, sameHeight]).toEqual([true, false]);
  for (const child of board!.children)
    await expect(inside(child.getBoundingClientRect(), b)).toBe(true);
}
