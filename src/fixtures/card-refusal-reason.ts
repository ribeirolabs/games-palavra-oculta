import { expect, waitFor, within } from "storybook/test";

import type { RefusableCard } from "../engine/view";
import type { GameState, Player, ScreenMode } from "../engine/types";
import { t } from "../i18n";
import { betGame } from "./all-or-nothing-closed";
import { up } from "./wire-reaction";

/** Nina to play with this card first in her hand and open; Leo and Bia as given. */
export function refusedGame(
  screenMode: ScreenMode,
  card: RefusableCard,
  { leo, bia }: { leo?: Partial<Player>; bia?: Partial<Player> } = {},
): GameState {
  const state = betGame(screenMode, { hand: [up(card), up("x-ray")] });
  const changes: Record<string, Partial<Player> | undefined> = { leo, bia };
  return {
    ...state,
    players: state.players.map((p) => ({ ...p, ...changes[p.id] })),
  };
}

/** Jogar is grey and says this reason, whole and in view. */
export async function expectRefusal(
  root: HTMLElement,
  key: RefusableCard | "onlyAway",
) {
  const text = t(`card-refusal-reason.${key}`);
  const play = within(root).getByRole("button", { name: /^Jogar$/ });
  await expect(play).toBeDisabled();
  await waitFor(() => expect(play).toHaveAccessibleDescription(text));
  const shown = within(root).getByText(text);
  await waitFor(() => expect(getComputedStyle(shown).opacity).toBe("1"));
  await expect(shown.scrollWidth).toBeLessThanOrEqual(shown.clientWidth);
  for (const status of root.querySelectorAll("[data-status]"))
    await expect(status.scrollWidth).toBeLessThanOrEqual(status.clientWidth);
}
