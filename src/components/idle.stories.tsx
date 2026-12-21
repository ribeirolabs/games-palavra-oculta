import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { reduce } from "../engine/reduce";
import type { ActionInput } from "../engine/types";
import { publicView } from "../engine/view";
import {
  act,
  amount,
  anglesOf,
  finishAmounts,
  idleGame,
  loopsOf,
  moving,
  pause,
  poseAt,
  settles,
  settlingTime,
  silently,
  soon,
  type IdleSetup,
  type Step,
} from "../fixtures/idle";
import { down, up } from "../fixtures/wire-reaction";
import { t } from "../i18n";
import { SingleScreen } from "../screens/single/SingleScreen";
import { TvScreen } from "../screens/tv/TvScreen";
import { PlayerPanel } from "./PlayerPanel/PlayerPanel";

interface IdleGameProps {
  setup?: IdleSetup;
  /** Done one by one by "Host". */
  steps?: Step[];
  single?: boolean;
}

/** The real screen on a game at rest, acted on from outside it. */
function IdleGame({ setup = {}, steps = [], single = false }: IdleGameProps) {
  const [state, setState] = useState(() =>
    idleGame(setup, single ? "single" : "split", Date.now()),
  );
  const [done, setDone] = useState(0);
  const dispatch = (action: ActionInput) =>
    setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }));
  return (
    <>
      {single ? (
        <SingleScreen state={state} dispatch={dispatch} />
      ) : (
        <TvScreen state={state} />
      )}
      <button
        type="button"
        className="fixed top-0 left-0 z-50 bg-iron-975 px-2 text-brass-300"
        onClick={() => {
          const step = steps[done];
          if (!step) return;
          setDone(done + 1);
          setState(step(state, Date.now()));
        }}
      >
        Host
      </button>
    </>
  );
}

const meta = {
  title: "Components/Idle",
  component: IdleGame,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof IdleGame>;

export default meta;
type Story = StoryObj<typeof meta>;

const next = (root: HTMLElement) =>
  userEvent.click(within(root).getByRole("button", { name: "Host" }));
const hand = (root: Element) =>
  root.querySelector<HTMLElement>(
    `[role="group"][aria-label="${t("ui-stage-footer.hand")}"]`,
  )!;
const playing = (root: Element) => root.querySelector("[data-playing]");
const passTurn = act({ type: "passTurn" });
/** An idle loop's delay, name and length: all that could tell two apart. */
const loopOf = (el: Element) =>
  loopsOf(el)
    .filter((a) => (a.effect as KeyframeEffect).target === el)
    .map((a) => {
      const { delay, duration, iterations, easing } = a.effect!.getTiming();
      return { name: a.animationName, delay, duration, iterations, easing };
    });

// ---------- At rest

/** Everything that moves, in step with the page. Nothing else does. */
const atRest: Story["play"] = async ({ canvasElement: root, args }) => {
  await settles(1, 1, 1);
  const loops = loopsOf(root);
  await expect(loops.every((loop) => loop.startTime === 0)).toBe(true);
  const eight = args.setup?.players === 8;
  await expect(moving(root, "idle-light")).toHaveLength(1);
  await expect(moving(root, "idle-float")).toHaveLength(3);
  // Only the rare one
  await expect(moving(root, "idle-glow")).toHaveLength(1);
  // "aeroporto" with A and T open
  await expect(moving(root, "idle-tile")).toHaveLength(7);
  // Three cards for each of the others, but not for the one who is out
  await expect(moving(root, "idle-mini")).toHaveLength(eight ? 18 : 3);
};
export const AtRest: Story = { play: atRest };
export const AtRestEight: Story = {
  args: { setup: { players: 8 } },
  play: atRest,
};
export const AtRestSingle: Story = {
  args: { setup: { players: 8 }, single: true },
  play: atRest,
};

/** Five places: the cards rise 10 px of the stage there too, and the played ones never move. */
export const FullHand: Story = {
  args: { setup: { waiting: true } },
  play: async ({ canvasElement: root }) => {
    await settles(1, 1, 1);
    const cards = moving(root, "idle-float");
    await expect(cards).toHaveLength(3);
    for (const part of ["waiting-double", "waiting-bet"])
      await expect(
        loopsOf(root.querySelector(`[data-part="${part}"]`)!),
      ).toHaveLength(0);
    const well = hand(root).parentElement!;
    const px = well.getBoundingClientRect().width / well.offsetWidth;
    for (const card of cards) {
      const top = () => card.getBoundingClientRect().top;
      const rise = poseAt(card, 0, top) - poseAt(card, 1.8, top);
      await expect(Math.abs(rise / px - 10)).toBeLessThan(0.1);
    }
  },
};

/** No leak: a face-down card moves as any other in its place, and never glows. */
export const FaceDown: Story = {
  args: { setup: { hand: [down("shield"), up("x-ray"), down("deflect")] } },
  play: async ({ canvasElement: root }) => {
    await expect(moving(root, "idle-glow")).toHaveLength(0);
    moving(root, "idle-float").forEach((el, i) =>
      expect(loopOf(el)).toEqual([
        {
          name: "idle-float",
          delay: i * -900,
          duration: 3600,
          iterations: Infinity,
          easing: "linear",
        },
      ]),
    );
    // Bia's, first in the row, with a face-down one in the middle
    moving(root, "idle-mini").forEach((el, i) =>
      expect(loopOf(el)).toEqual([
        {
          name: "idle-circle",
          delay: i * -900,
          duration: 6000,
          iterations: Infinity,
          easing: "linear",
        },
      ]),
    );
  },
};

/** 24 points of each turn, against the design's formula. */
export const Circle: Story = {
  play: async ({ canvasElement: root }) => {
    await settles(1, 1, 1);
    for (const [kind, side, tilt] of [
      ["idle-tile", 11, 7],
      ["idle-mini", 20, 10],
    ] as const) {
      const face = moving(root, kind)[0]!;
      for (let i = 0; i < 24; i++) {
        const a = (2 * Math.PI * i) / 24;
        const now = poseAt(face, i / 4, anglesOf);
        await expect(Math.abs(now.side + side * Math.cos(a))).toBeLessThan(0.3);
        await expect(Math.abs(now.up - tilt * Math.sin(a))).toBeLessThan(0.3);
      }
    }
  },
};

/** Opening a letter shifts no other tile, which keeps its delay and its element. */
export const LetterOpens: Story = {
  args: { steps: [silently(act({ type: "callLetter", letter: "R" }))] },
  play: async ({ canvasElement: root }) => {
    const before = new Map(
      moving(root, "idle-tile").map((el) => [el, loopOf(el)]),
    );
    await next(root);
    const after = moving(root, "idle-tile");
    await expect(after).toHaveLength(before.size - 2);
    for (const el of after) await expect(loopOf(el)).toEqual(before.get(el));
  },
};

// ---------- Settling and growing

/** Everything settles in 0.3 s, and grows back in 0.8 s. */
export const Paused: Story = {
  args: { steps: [pause(true), pause(false)] },
  play: async ({ canvasElement: root }) => {
    await settles(1, 1, 1);
    await next(root);
    await expect(settlingTime("hand")).toBe(300);
    await settles(0, 0, 0);
    await next(root);
    await expect(amount("hand")).toBeLessThan(0.5);
    await expect(settlingTime("hand")).toBe(800);
    await settles(1, 1, 1);
  },
};

/** X-Ray's Cancelar, as an undo leaves the game: its card is back in the hand. */
const cancelXRay: Step = (state) => ({
  ...state,
  phase: { kind: "turn" },
  players: state.players.map((p) =>
    p.id === "nina" ? { ...p, hand: [...p.hand, up("x-ray")] } : p,
  ),
  events: [],
});
const openXRay = silently(
  act({ type: "playCard", player: "nina", card: "x-ray" }),
);
/** The game is paused and goes on while the scene still plays: all stay still until its end. */
export const ResumedMidScene: Story = {
  args: {
    steps: [openXRay, cancelXRay, pause(true), pause(false)],
  },
  play: async ({ canvasElement: root }) => {
    for (let i = 0; i < 4; i++) await next(root);
    await expect(playing(root)).not.toBeNull();
    await settles(0, 0, 0);
    await soon(() => expect(playing(root)).toBeNull());
    await settles(1, 1, 1);
  },
};

/** Only the closed tiles settle, the ones being typed on too. */
export const Guessing: Story = {
  args: { single: true },
  play: async ({ canvasElement: root }) => {
    await settles(1, 1, 1);
    await userEvent.keyboard("{Enter}");
    await soon(() => expect(root.querySelector("[data-still]")).not.toBeNull());
    await settles(1, 1, 0);
  },
};

/** The board of a position pick. */
export const PickingPosition: Story = {
  args: {
    single: true,
    steps: [openXRay],
  },
  play: async ({ canvasElement: root }) => {
    await next(root);
    await soon(() => expect(root.querySelector("[data-still]")).not.toBeNull());
    await finishAmounts();
    await expect(amount("word")).toBe(0);
  },
};

/** With no scene, the new hand and light grow from 0. The same turn drawn again starts nothing. */
const turnPasses: Story["play"] = async ({ canvasElement: root }) => {
  await settles(1, 1, 1);
  await next(root);
  await expect(playing(root)).toBeNull();
  await expect(amount("turn")).toBeLessThan(0.5);
  await finishAmounts();
  await expect(amount("turn")).toBe(1);
  await next(root);
  await expect(amount("turn")).toBe(1);
  await next(root);
  await expect(amount("turn")).toBe(1);
};
/** Bia's turn, then a pause and back: a new moment each time on the single screen. */
const passes = [passTurn, pause(true), pause(false)];
export const TurnPasses: Story = {
  args: { setup: { players: 8, seconds: 0 }, steps: passes },
  play: turnPasses,
};
export const TurnPassesSingle: Story = {
  args: { setup: { players: 8, seconds: 0 }, steps: passes, single: true },
  play: turnPasses,
};

const guess = silently(act({ type: "guessWord", guess: "aeroporto" }));
/** With no turn on, all settle. The next round grows from 0. */
export const RoundEndsAndStarts: Story = {
  args: { steps: [guess, (_, now) => idleGame({}, "split", now)] },
  play: async ({ canvasElement: root }) => {
    await settles(1, 1, 1);
    await next(root);
    await expect(settlingTime("word")).toBe(400);
    await settles(0, 0, 0);
    await next(root);
    await expect(moving(root, "idle-light")).toHaveLength(1);
    await expect(amount("hand")).toBeLessThan(0.5);
    await settles(1, 1, 1);
  },
};

// ---------- Scenes

/** A letter's copies have their originals' pose on their first frame, then all settle, and grow once it is over. */
const sceneStarts: Story["play"] = async ({ canvasElement: root }) => {
  await settles(1, 1, 1);
  const kinds = ["idle-light", "idle-float", "idle-mini", "idle-tile"];
  const poses = (within: Element) =>
    kinds.map((kind) =>
      moving(within, kind).map((el) => getComputedStyle(el).transform),
    );
  let seen: { stage: string[][]; copy: string[][]; hand: number } | undefined;
  const watch = new MutationObserver(() => {
    const scene = root.querySelector('[data-part="before"]')?.parentElement;
    if (seen || !scene) return;
    const stage = root
      .querySelector('[data-part="players"]')!
      .closest('[class*="flex-col"]')!;
    seen = { stage: poses(stage), copy: poses(scene), hand: amount("hand") };
  });
  watch.observe(root, { childList: true, subtree: true });
  await next(root);
  await soon(() => expect(seen).toBeDefined());
  watch.disconnect();
  await expect(seen!.hand).toBeGreaterThan(0.9);
  await expect(seen!.copy.map((k) => k.length)).toEqual([1, 3, 3, 7]);
  // The real board already shows the letter: the two tiles it opened are still
  await expect(seen!.stage.map((k) => k.length)).toEqual([1, 3, 3, 5]);
  await expect(seen!.copy.slice(0, 3)).toEqual(seen!.stage.slice(0, 3));
  await expect(seen!.copy[3]).toEqual(expect.arrayContaining(seen!.stage[3]!));
  await expect(new Set(seen!.copy[3]).size).toBeGreaterThan(1);
  await settles(0, 0, 0);

  await soon(() => expect(playing(root)).toBeNull());
  await expect(amount("hand")).toBeLessThan(0.5);
  await settles(1, 1, 1);
};
const letter = act({ type: "callLetter", letter: "R" });
export const SceneStartsAndEnds: Story = {
  args: { steps: [letter] },
  play: sceneStarts,
};
export const SceneStartsAndEndsSingle: Story = {
  args: { steps: [letter], single: true },
  play: sceneStarts,
};

// ---------- Never

/** The host's panel has no idle loop. */
export const HostPanel: Story = {
  render: () => {
    const view = publicView(idleGame({ players: 8 }, "split", 0));
    return (
      <div className="flex w-100 flex-col gap-2 p-4">
        {view.players.map((player) => (
          <PlayerPanel
            key={player.id}
            player={player}
            layout="admin"
            role={player.id === "nina" ? "current" : undefined}
            maxWrongLetters={null}
          />
        ))}
      </div>
    );
  },
  play: async ({ canvasElement: root }) => {
    await expect(loopsOf(root)).toHaveLength(0);
    await settles(0, 0, 0);
  },
};

/** Every rule that starts a loop or an amount asks for motion. */
export const ReducedMotion: Story = {
  play: async () => {
    const loose: string[] = [];
    let asking = 0;
    const read = (rules: CSSRuleList, asks: boolean) => {
      for (const rule of rules) {
        if (rule instanceof CSSStyleRule && /idle-/.test(rule.cssText)) {
          const { animationName, animation } = rule.style;
          const moves =
            /idle-/.test(animationName + animation) ||
            /--idle-(row|hand|word|card): ?1/.test(rule.style.cssText);
          if (moves && asks) asking++;
          else if (moves) loose.push(rule.selectorText);
        }
        if ("cssRules" in rule)
          read(
            rule.cssRules as CSSRuleList,
            asks ||
              (rule instanceof CSSMediaRule &&
                rule.conditionText.includes(
                  "prefers-reduced-motion: no-preference",
                )),
          );
      }
    };
    for (const sheet of document.styleSheets) read(sheet.cssRules, false);
    await expect(loose).toEqual([]);
    await expect(asking).toBeGreaterThan(5);
  },
};
