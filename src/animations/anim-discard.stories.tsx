import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../engine/reduce";
import type {
  CardId,
  GameState,
  PendingCard,
  ScreenMode,
} from "../engine/types";
import { doubleGame } from "../fixtures/anim-double";
import { fullHand, heldCards } from "../fixtures/fix-last-place-card-wait";
import { t } from "../i18n";
import { SingleScreen } from "../screens/single/SingleScreen";
import { TvScreen } from "../screens/tv/TvScreen";
import { discardSteps } from "./anim-discard.timing";

// Developer text, not game text. The buttons at the top make the choice, as
// the admin does; on the single screen the cards' marks work too.

function Live({ start }: { start: GameState }) {
  const [state, setState] = useState(start);
  const [run, setRun] = useState(0);
  const pending = state.pendingCards[0];
  const act = (action: Parameters<typeof reduce>[1]) =>
    setState((s) => reduce(s, action));
  const resolve = (discard: number | "new") =>
    pending &&
    act({
      type: "resolveIncomingCard",
      pending: pending.id,
      discard,
      now: Date.now(),
      seed: 1,
    });
  return (
    <>
      {state.settings.screenMode === "single" ? (
        <SingleScreen
          key={run}
          state={state}
          dispatch={(action) => act({ ...action, now: Date.now(), seed: 1 })}
        />
      ) : (
        <TvScreen key={run} state={state} />
      )}
      <div className="fixed top-0 left-0 z-50 flex gap-4 bg-iron-975 px-2 text-brass-300">
        {([0, 1, 2, "new"] as const).map((discard) => (
          <button key={discard} type="button" onClick={() => resolve(discard)}>
            {discard === "new" ? "Refuse" : `Discard ${discard + 1}`}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setState(start);
            setRun(run + 1);
          }}
        >
          Replay
        </button>
      </div>
    </>
  );
}

const meta = {
  title: "Animations/Discard",
  component: Live,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Davi alone in last place with a full hand: the choice at the round end. */
const lastPlace = (
  card: CardId,
  mode: ScreenMode,
  shop = false,
  hand = fullHand,
) => {
  const state = heldCards([{ name: "Davi", card, hand }], mode);
  return {
    ...state,
    settings: { ...state.settings, shop },
    // Points to buy with, so the shop opens
    players: state.players.map((p) => ({ ...p, score: p.score + 10 })),
    heldBack: [{ kind: "shopOrRoundStart" as const }],
  };
};

/** Nina, in her turn, earned `cards` with a full hand. */
const inTurn = (cards: CardId[], mode: ScreenMode, doubles = 0): GameState => ({
  ...doubleGame({ doubles, hand: fullHand }, mode, Date.now()),
  pendingCards: cards.map((card, i): PendingCard => ({
    id: 900 + i,
    player: "nina",
    card,
    source: "streak",
  })),
  pauseReasons: ["incomingCard"],
});

const scene = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-part="discard"]');

/** Makes the choice, watches its card leave the screen, and nothing stays behind. */
const chooses =
  (discard: number | "new", nextRound = false): Story["play"] =>
  async ({ canvasElement: root, canvas }) => {
    await userEvent.click(
      canvas.getByRole("button", {
        name: discard === "new" ? "Refuse" : `Discard ${discard + 1}`,
      }),
    );
    await waitFor(() => expect(scene(root)).not.toBeNull());
    const layer = scene(root)!;
    const fresh = layer.querySelector('[data-part="new-card"]')!;
    const hand = [...layer.querySelectorAll('[data-part="hand-card"]')];
    const { settled, length } = discardSteps(discard, nextRound);
    const moves = root
      .querySelector("main")!
      .getAnimations({ subtree: true })
      .filter((a) => layer.contains((a.effect as KeyframeEffect).target));
    const seek = (seconds: number) =>
      moves.forEach((a) => {
        a.pause();
        a.currentTime = seconds * 1000;
      });
    const top = (el: Element) => el.getBoundingClientRect().top;
    // The results stay under the cards: the next word or the shop isn't there yet.
    const results = () => root.querySelector('[data-part="round-end"]');
    if (nextRound) await expect(results()).not.toBeNull();

    // The chosen card is out of the screen, and only it
    seek(0.999);
    const bottom = layer.getBoundingClientRect().bottom;
    const leaving = discard === "new" ? fresh : hand[discard]!;
    await expect(top(leaving)).toBeGreaterThanOrEqual(bottom - 1);
    for (const card of [fresh, ...hand])
      if (card !== leaving) await expect(top(card)).toBeLessThan(bottom);

    // The new one is in its place, in line with the others
    seek(settled - 0.001);
    if (discard !== "new") {
      const beside = hand.find((card) => card !== leaving)!;
      await expect(Math.abs(top(fresh) - top(beside))).toBeLessThan(3);
    }
    moves.forEach((a) => a.play());
    if (nextRound) {
      await waitFor(() => expect(results()).toBeNull(), { timeout: 4000 });
      // It comes up under the scene, which still fades.
      await expect(scene(root)).not.toBeNull();
    }
    await waitFor(() => expect(scene(root)).toBeNull(), {
      timeout: length * 1000 + 3000,
    });
  };

export const LastPlaceKeeps: Story = {
  args: { start: lastPlace("second-chance", "single") },
  play: chooses(1, true),
};
export const LastPlaceRefuses: Story = {
  args: { start: lastPlace("second-chance", "single") },
  play: chooses("new", true),
};
/** The shop opens under the scene. */
export const LastPlaceKeepsBeforeShop: Story = {
  args: { start: lastPlace("second-chance", "split", true) },
  play: chooses(0, true),
};

/** A defense comes in for a defense: nothing on the TV names either. */
export const FaceDown: Story = {
  args: {
    start: lastPlace("shield", "split", false, ["block", "reverse", "curse"]),
  },
  play: async (context) => {
    const { canvasElement: root, canvas } = context;
    await userEvent.click(canvas.getByRole("button", { name: "Discard 2" }));
    await waitFor(() => expect(scene(root)).not.toBeNull());
    for (const id of ["shield", "reverse"] as const) {
      await expect(root.innerHTML).not.toContain(id);
      await expect(root).not.toHaveTextContent(t(`i18n-cards.${id}.name`));
    }
  },
};

/** In the turn, the card lands on the footer's own. */
export const TurnKeeps: Story = {
  args: { start: inTurn(["second-chance"], "split") },
  play: chooses(2),
};
export const TurnRefuses: Story = {
  args: { start: inTurn(["second-chance"], "split") },
  play: chooses("new"),
};
/** A played Double waits in the hand: four places, not three. */
export const TurnKeepsWithDouble: Story = {
  args: { start: inTurn(["second-chance"], "split", 1) },
  play: chooses(0),
};

/** The next choice waits for the first one's scene. */
export const TwoWaiting: Story = {
  args: { start: inTurn(["second-chance", "x-ray"], "single") },
  play: async (context) => {
    const { canvasElement: root } = context;
    const choice = { name: t("ui-incoming-card.region") };
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(scene(root)).not.toBeNull());
    // The scene's copy is hidden from the tree, and the choice isn't up.
    await expect(within(root).queryByRole("region", choice)).toBeNull();
    await waitFor(
      () => expect(within(root).getByRole("region", choice)).toBeVisible(),
      { timeout: 5000 },
    );
    await waitFor(() => expect(scene(root)).toBeNull());
  },
};
