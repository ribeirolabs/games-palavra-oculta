import { expect, within } from "storybook/test";

import { t } from "../i18n";

/** Checks the single screen's paused line: "Jogo pausado", Continuar beside it, then only Desfazer and the menu. Returns Continuar. */
export async function expectPausedLine(canvasElement: HTMLElement) {
  // A layer over the turn leaves the turn's own line below it, inert.
  const found = within(canvasElement)
    .getAllByRole("button", { name: t("ui-host-controls.resume") })
    .filter((button) => !button.closest("[inert]"));
  await expect(found).toHaveLength(1);
  const resume = found[0]!;
  await expect(resume).toHaveAttribute("aria-keyshortcuts", "Space");
  await expect(resume.previousElementSibling?.textContent).toBe(
    t("wire-card-position.gamePaused"),
  );
  const line = resume.parentElement!.parentElement!;
  await expect(
    [...line.querySelectorAll("button")].map((b) => b.textContent),
  ).toEqual([
    `${t("ui-host-controls.resume")}${t("ui-host-controls.keySpace")}`,
    expect.stringMatching(/^Desfazer.*Ctrl Z$/),
    "",
  ]);
  return resume;
}
