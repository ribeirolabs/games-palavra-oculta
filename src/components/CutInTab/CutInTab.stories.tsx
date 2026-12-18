import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import type { Player } from "../../engine/types";
import { publicView } from "../../engine/view";
import { makePlayer, makeState } from "../../fixtures";
import { PlayerPanel, PlayerRow } from "../PlayerPanel/PlayerPanel";
import { CutInTabs, type CutInTabsProps } from "./CutInTab";
import { afterTurn } from "./order";

// The tv-round sample: Nina to play.
const five = ["Bia", "Leo", "Nina", "Davi", "Rui"];
const eight = ["Bia", "Leo", "Nina", "Davi", "Rui", "Ana", "Caio", "Lia"];

function players(names: string[]) {
  const list: Player[] = names.map((name) =>
    makePlayer(name.toLowerCase(), { name }),
  );
  return publicView(
    makeState({
      players: list,
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    }),
  ).players;
}

/** The top of the 1920×1080 stage: the players slot with its panels, the tabs over it. */
function Canvas(props: CutInTabsProps) {
  return (
    <div
      data-testid="canvas"
      className="relative h-[300px] w-[1920px] texture-stone"
    >
      <div className="absolute top-0 left-1/2 flex max-w-[1720px] -translate-x-1/2 items-start border-t-4 border-brass-420">
        <PlayerRow>
          {props.players.map((p) => (
            <PlayerPanel
              key={p.id}
              player={p}
              layout="tv"
              role={p.id === props.current ? "current" : undefined}
              maxWrongLetters={null}
            />
          ))}
        </PlayerRow>
      </div>
      <CutInTabs {...props} />
    </div>
  );
}

const meta = {
  title: "Components/CutInTab",
  component: Canvas,
  parameters: { layout: "fullscreen" },
  args: {
    players: players(five),
    current: "nina",
    tabs: [{ player: "davi", key: "4" }],
    look: "offer",
    onCutIn: fn(),
  },
} satisfies Meta<typeof Canvas>;

export default meta;
type Story = StoryObj<typeof meta>;

/** single-screen: key 4 under Davi, at x 1180, y 192 on the canvas. */
export const OneTab: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const tab = canvas.getByRole("button", { name: "Davi fura a fila" });
    const box = canvas.getByTestId("canvas").getBoundingClientRect();
    const rect = tab.getBoundingClientRect();
    await expect(Math.round(rect.left - box.left)).toBe(1180);
    await expect(Math.round(rect.top - box.top)).toBe(192);
    await userEvent.click(tab);
    await expect(args.onCutIn).toHaveBeenCalledWith("davi");
  },
};

/** single-screen-cut-in-two-holders: Davi 4, then Bia 5, in seat order after Nina. */
export const TwoTabs: Story = {
  args: {
    tabs: afterTurn(players(five), "nina", ["bia", "davi"]).map(
      (player, i) => ({ player, key: String(4 + i) }),
    ),
  },
  play: async ({ canvasElement }) => {
    const keys = within(canvasElement)
      .getAllByRole("button")
      .map((b) => [
        b.getAttribute("aria-label"),
        b.getAttribute("aria-keyshortcuts"),
      ]);
    await expect(keys).toEqual([
      ["Bia fura a fila", "5"],
      ["Davi fura a fila", "4"],
    ]);
  },
};

/** single-screen-cut-in-paused: grey and disabled, the keycap kept. */
export const Paused: Story = {
  args: { look: "paused" },
  play: async ({ canvasElement }) => {
    const tab = within(canvasElement).getByRole("button", {
      name: "Davi: Fura-fila indisponível na pausa",
    });
    await expect(tab).toBeDisabled();
    await expect(tab).toHaveTextContent("4");
  },
};

/** tv-cut-in-guessing: "Está chutando" under Davi. */
export const Guessing: Story = {
  args: { look: "guessing", tabs: [{ player: "davi" }] },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("status", {
        name: "Davi está chutando",
      }),
    ).toHaveTextContent("Está chutando");
  },
};

/** The row zooms with the panels; the seventh holder after Nina gets no key. */
export const EightPlayers: Story = {
  args: {
    players: players(eight),
    tabs: afterTurn(
      players(eight),
      "nina",
      eight.filter((n) => n !== "Nina").map((n) => n.toLowerCase()),
    ).map((player, i) => ({ player, key: i < 6 ? String(4 + i) : undefined })),
  },
};
