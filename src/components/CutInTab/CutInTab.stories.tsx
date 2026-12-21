import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import type { Player } from "../../engine/types";
import { publicView } from "../../engine/view";
import { makePlayer, makeState } from "../../fixtures";
import { PlayerPanel, PlayerRow } from "../PlayerPanel/PlayerPanel";
import { SLIDE } from "../../animations/turn-slide.timing";
import { timelineNow } from "../marks";
import { CutInTabs, type CutInTabsProps } from "./CutInTab";

// The tv-round sample: Nina to play.
const five = ["Bia", "Leo", "Nina", "Davi", "Rui"];
const eight = [
  "Bia",
  "Leo",
  "Maria Clara",
  "Nina",
  "Davi",
  "Rui",
  "Ana",
  "Guilherme",
];

const holders = eight
  .filter((name) => name !== "Nina")
  .map((name) => name.toLowerCase());

function players(names: string[]) {
  const list: Player[] = names.map((name) =>
    makePlayer(name.toLowerCase(), { name }),
  );
  return publicView(
    makeState({
      players: list,
      turn: { player: "nina" },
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
    cutIn: ["davi"],
    look: "offer",
    onPlay: fn(),
  },
} satisfies Meta<typeof Canvas>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A lone Cut In, under Davi at x 1180, y 192 on the canvas. */
export const CutInAlone: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const tab = canvas.getByRole("button", { name: "Davi fura a fila" });
    const box = canvas.getByTestId("canvas").getBoundingClientRect();
    const rect = tab.getBoundingClientRect();
    await expect(Math.round(rect.left - box.left)).toBe(1180);
    await expect(Math.round(rect.top - box.top)).toBe(192);
    await expect(Math.round(rect.height)).toBe(56);
    await userEvent.click(tab);
    await expect(args.onPlay).toHaveBeenCalledWith("davi", "cut-in");
  },
};

/** A lone Pressure takes the top place. */
export const PressureAlone: Story = {
  args: { cutIn: [], pressure: ["davi"] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const tab = canvas.getByRole("button", { name: "Davi joga Pressão" });
    const box = canvas.getByTestId("canvas").getBoundingClientRect();
    const rect = tab.getBoundingClientRect();
    await expect(Math.round(rect.top - box.top)).toBe(192);
    await userEvent.click(tab);
    await expect(args.onPlay).toHaveBeenCalledWith("davi", "pressure");
  },
};

/** pressure-anytime: Bia has both, Davi only Cut In, Leo only Pressure. The pair ends at 304 px, and only the last tab is round. */
export const Both: Story = {
  args: { cutIn: ["bia", "davi"], pressure: ["bia", "leo"] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("canvas").getBoundingClientRect();
    const tabs = canvas.getAllByRole("button");
    await expect(tabs.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Bia fura a fila",
      "Bia joga Pressão",
      "Leo joga Pressão",
      "Davi fura a fila",
    ]);
    await expect(
      Math.round(tabs[1]!.getBoundingClientRect().bottom - box.top),
    ).toBe(304);
    await expect(
      tabs.map((b) => getComputedStyle(b).borderBottomLeftRadius),
    ).toEqual(["0px", "14px", "14px", "14px"]);
  },
};

/** Grey and disabled. */
export const Paused: Story = {
  args: { ...Both.args, look: "paused" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const name of [
      "Bia: Fura-fila indisponível na pausa",
      "Bia: Pressão indisponível na pausa",
      "Leo: Pressão indisponível na pausa",
      "Davi: Fura-fila indisponível na pausa",
    ])
      await expect(canvas.getByRole("button", { name })).toBeDisabled();
  },
};

/** tv-cut-in-guessing: "Está chutando" under Davi. */
export const Guessing: Story = {
  args: { look: "guessing" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("status", {
        name: "Davi está chutando",
      }),
    ).toHaveTextContent("Está chutando");
  },
};

/** The tabs zoom with the panels. */
export const EightPlayers: Story = {
  args: {
    players: players(eight),
    cutIn: holders,
    pressure: holders,
  },
};

/** A long name is only in the label, so the tab keeps its width. */
export const LongName: Story = {
  args: {
    players: players(["Maria Eduarda Albuquerque", "Nina"]),
    cutIn: ["maria eduarda albuquerque"],
    pressure: ["maria eduarda albuquerque"],
  },
};

/** The slots go with the panels: halfway from Nina to Davi, both are 380 px wide. */
export const FollowsSlide: Story = {
  args: { cutIn: ["bia"], current: "davi" },
  render: (args) => (
    <Canvas
      {...args}
      slide={{
        from: "nina",
        to: "davi",
        start: timelineNow(),
        bar: 1,
        seconds: null,
        chained: false,
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const rows = canvasElement.querySelectorAll('[data-part="players"]');
    const tabs = rows[1]!;
    for (const a of tabs.getAnimations({ subtree: true })) {
      a.pause();
      a.currentTime = (SLIDE.go * 1000) / 2;
    }
    const widths = [...tabs.children].map((slot) =>
      Math.round(parseFloat(getComputedStyle(slot).width)),
    );
    await expect(widths).toEqual([320, 320, 380, 380, 320]);
  },
};
