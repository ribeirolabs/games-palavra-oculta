import { expect } from "storybook/test";

/** The round's results are drawn in the same stage as `layer`, behind it. */
export async function expectResultsBehind(layer: HTMLElement) {
  const overlay = layer.closest('[data-part="over-results"]')?.parentElement;
  const results = overlay?.querySelector('[data-part="round-end"]');
  await expect(results).toBeVisible();
}
