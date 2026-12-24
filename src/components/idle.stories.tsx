import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { StartupIntro } from "../animations/anim-startup";
import { reduce } from "../engine/reduce";
import { startTimer } from "../engine/timer";
import type {
  ActionInput,
  CardId,
  HeldCard,
  ShopOption,
} from "../engine/types";
import { publicView } from "../engine/view";
import { fakeReducedMotion, seek } from "../fixtures/anim-attack-open";
import {
  davi,
  heldCards,
  seven,
  three,
  type LastPlayer,
} from "../fixtures/fix-last-place-card-wait";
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
import { davisPressure } from "../fixtures/card-pressure-anytime";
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

const isSliding = (root: Element) => !!root.querySelector("[data-sliding]");

/**
 * The row and the hand settle as the plate sets off, and grow back from rest
 * in 0.8 s once it lands. A pause and back start nothing.
 */
const turnPasses: Story["play"] = async ({ canvasElement: root }) => {
  // The turn passes once the time is up
  await settles(0, 1, 1);
  await next(root);
  await expect(playing(root)).toBeNull();
  await soon(() => expect(isSliding(root)).toBe(true));
  await expect(settlingTime("hand")).toBe(400);
  await soon(() => expect(isSliding(root)).toBe(false));
  await expect(settlingTime("hand")).toBe(800);
  await settles(1, 1, 1);
  await next(root);
  await next(root);
  await expect(isSliding(root)).toBe(false);
  await settles(1, 1, 1);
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

/** A miss in the warning: the shake stops as the plate sets off, and the new turn's row grows back. */
export const WarningTurnPasses: Story = {
  args: {
    setup: { seconds: 12 },
    steps: [silently(act({ type: "callLetter", letter: "Z" }))],
  },
  play: async ({ canvasElement: root }) => {
    await settles(0, 1, 1);
    await expect(shakeOf(root)).toBeDefined();
    await next(root);
    await soon(() => expect(isSliding(root)).toBe(true));
    // The plate has the light then, and no panel shakes.
    await expect(
      [...root.querySelectorAll(".idle-shake")].flatMap((el) =>
        el.getAnimations(),
      ),
    ).toEqual([]);
    await soon(() => expect(isSliding(root)).toBe(false));
    await settles(1, 1, 1);
  },
};

/** Under reduced motion the turn passes in one frame: nothing slides. */
export const TurnPassesReducedMotion: Story = {
  args: { setup: { seconds: 0 }, steps: [passTurn] },
  beforeEach: fakeReducedMotion,
  play: async ({ canvasElement: root }) => {
    await next(root);
    await expect(isSliding(root)).toBe(false);
    await new Promise((r) => setTimeout(r, 100));
    await expect(isSliding(root)).toBe(false);
  },
};

const guess = silently(act({ type: "guessWord", guess: "aeroporto" }));
/** With no turn on, all settle. The next round's plate falls, and they grow 0.4 s after it sets off. */
export const RoundEndsAndStarts: Story = {
  args: {
    steps: [
      guess,
      (_, now) => ({ ...idleGame({}, "split", now), roundNumber: 4 }),
    ],
  },
  play: async ({ canvasElement: root }) => {
    await settles(1, 1, 1);
    await next(root);
    await expect(settlingTime("word")).toBe(400);
    await settles(0, 0, 0);
    await next(root);
    await expect(moving(root, "idle-light")).toHaveLength(1);
    await soon(() => expect(isSliding(root)).toBe(true));
    const set = performance.now();
    await expect(amount("hand")).toBeLessThan(0.5);
    await soon(() => expect(isSliding(root)).toBe(false));
    await expect(performance.now() - set).toBeLessThan(600);
    await expect(settlingTime("hand")).toBe(800);
    await settles(1, 1, 1);
  },
};

// ---------- The timer's warning

const panelOf = (root: Element) =>
  moving(root, "idle-light")[0]!.closest<HTMLElement>(".idle-shake")!;
const shakeOf = (root: Element) =>
  panelOf(root)
    .getAnimations()
    .find((a): a is CSSAnimation => a instanceof CSSAnimation);

/**
 * The light and the small cards settle in 0.6 s, and the panel shakes once for
 * each number on the disc, at most `px` to the left.
 */
const shakes =
  (px: number, duration: number): Story["play"] =>
  async ({ canvasElement: root }) => {
    await settles(0, 1, 1);
    const panel = panelOf(root);
    await expect(getComputedStyle(panel).zIndex).toBe("1");
    const number = () => within(root).getByRole("timer").textContent;
    const seen: [string | null, string][] = [];
    const read = () => {
      const name = shakeOf(root)?.animationName;
      if (name && seen.at(-1)?.[1] !== name) seen.push([number(), name]);
      return seen.length;
    };
    await soon(() => expect(read()).toBe(2));
    await expect(Number(seen[0]![0]) - Number(seen[1]![0])).toBe(1);

    const shake = shakeOf(root)!;
    const timing = shake.effect!.getTiming();
    await expect(timing).toMatchObject({ duration, iterations: 1 });
    shake.currentTime = 0.15 * duration;
    const m = new DOMMatrix(getComputedStyle(panel).transform);
    await expect(m.m41).toBeCloseTo(-px, 3);
    await expect((Math.asin(m.m12) * 180) / Math.PI).toBeCloseTo(
      (0.35 * px) / 5,
      3,
    );
  };
export const Warning: Story = {
  args: { setup: { players: 8, seconds: 13.9 } },
  play: shakes(5, 450),
};
export const WarningSingle: Story = {
  args: { setup: { seconds: 13.9 }, single: true },
  play: shakes(5, 450),
};
/** Twice as hard, and longer. */
export const LastThree: Story = {
  args: { setup: { seconds: 2.9 } },
  play: shakes(10, 650),
};

/** Under Pressure the turn's 5 s are all in the warning. */
export const PressureTurn: Story = {
  args: {
    setup: { players: 8 },
    steps: [silently((state, now) => davisPressure(state, now, "nina"))],
  },
  play: async (context) => {
    const { canvasElement: root } = context;
    await settles(1, 1, 1);
    await expect(shakeOf(root)).toBeUndefined();
    await next(root);
    await expect(settlingTime("row")).toBe(600);
    await expect(within(root).getByRole("timer")).toHaveTextContent("5");
    await expect(shakeOf(root)?.effect?.getTiming().duration).toBe(450);
    await settles(0, 1, 1);
  },
};

/** At 0 the panel is still, and the row stays settled. */
export const TimeUp: Story = {
  args: { setup: { seconds: 0 } },
  play: async ({ canvasElement: root }) => {
    await settles(0, 1, 1);
    await expect(panelOf(root)).toHaveAttribute("data-hurry", "over");
    await expect(shakeOf(root)).toBeUndefined();
  },
};

/** A pause stops the shake too. On again, only the row stays settled. */
export const PausedInWarning: Story = {
  args: {
    setup: { seconds: 12 },
    steps: [pause(true), pause(false)],
  },
  play: async ({ canvasElement: root }) => {
    await settles(0, 1, 1);
    await next(root);
    await settles(0, 0, 0);
    await expect(shakeOf(root)).toBeUndefined();
    await next(root);
    await settles(0, 1, 1);
    await expect(shakeOf(root)).toBeDefined();
  },
};

/** The round ends in the warning: no panel is left to shake. */
export const RoundEndsInWarning: Story = {
  args: { setup: { seconds: 12 }, steps: [guess] },
  play: async ({ canvasElement: root }) => {
    await settles(0, 1, 1);
    await next(root);
    await expect(root.querySelector("[data-hurry]")).toBeNull();
    await settles(0, 0, 0);
  },
};

// ---------- Scenes

const letter = act({ type: "callLetter", letter: "R" });

/** A letter in the middle of a shake: the scene measures the panel unshifted. */
export const SceneStartsMidShake: Story = {
  args: {
    setup: { seconds: 4.9 },
    steps: [letter],
  },
  play: async ({ canvasElement: root }) => {
    const shake = shakeOf(root)!;
    shake.pause();
    shake.currentTime = 0.15 * 450;
    const panel = panelOf(root);
    await expect(getComputedStyle(panel).transform).not.toBe("none");
    let seen: string | undefined;
    const watch = new MutationObserver(() => {
      if (playing(root)) seen ??= getComputedStyle(panel).transform;
    });
    watch.observe(root, { childList: true, subtree: true });
    await next(root);
    await soon(() => expect(seen).toBeDefined());
    watch.disconnect();
    await expect(seen).toBe("none");
    // The 10 s it gives leave her in the warning, but nothing shakes in the scene
    await expect(panelOf(root)).toHaveAttribute("data-hurry");
    await expect(shakeOf(root)).toBeUndefined();
  },
};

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
export const SceneStartsAndEnds: Story = {
  args: { steps: [letter] },
  play: sceneStarts,
};
export const SceneStartsAndEndsSingle: Story = {
  args: { steps: [letter], single: true },
  play: sceneStarts,
};

// ---------- Cards shown on their own

/** `count` of them turn, and all else is settled. */
const shows = async (root: Element, count: number) => {
  await soon(() => expect(moving(root, "idle-shown")).toHaveLength(count));
  await soon(() => expect(playing(root)).toBeNull());
  await settles(0, 0, 0, count && 1);
  for (const el of moving(root, "idle-shown")) {
    // 4.3 times its width, whatever its zoom
    const depth = parseFloat(
      getComputedStyle(el).getPropertyValue("--idle-depth"),
    );
    await expect(Math.abs(depth / el.offsetWidth - 4.3)).toBeLessThan(0.02);
    const pose = poseAt(el, 0, anglesOf);
    await expect(pose.side).toBeCloseTo(-13, 1);
    await expect(poseAt(el, 1.5, anglesOf).up).toBeCloseTo(8, 1);
  }
};
const afterSteps =
  (count: number): Story["play"] =>
  async ({ canvasElement: root, args }) => {
    for (let i = 0; i < args.steps!.length; i++) await next(root);
    await shows(root, count);
  };

/** Its details hold the time, and the host's pause comes on top. */
export const ShownWhilePaused: Story = {
  args: {
    steps: [
      act({
        type: "openCardDetails",
        details: { kind: "hand", owner: "nina", index: 1 },
      }),
      pause(true),
    ],
  },
  play: afterSteps(1),
};

/** With no turn on. From four they are small, and still. */
const lastPlace = (...last: LastPlayer[]): Story => ({
  render: () => <TvScreen state={heldCards(last, "split")} />,
  play: ({ canvasElement: root }) =>
    shows(root, last.length > 3 ? 0 : last.length),
});
export const LastPlaceOne = lastPlace(davi);
export const LastPlaceThree = lastPlace(...three);
export const LastPlaceFour = lastPlace(...seven.slice(0, 4));

/** The attack's card and each defense shown. */
const defenses = (...ids: CardId[]): Story => ({
  args: {
    setup: { hand: [up("block")] },
    steps: [
      silently((state, now) =>
        act(
          { type: "playCard", player: "nina", card: "block" },
          { type: "chooseTarget", target: "bia" },
        )(
          {
            ...state,
            players: state.players.map((p) =>
              p.id === "bia" ? { ...p, hand: ids.map((id) => up(id)) } : p,
            ),
          },
          now,
        ),
      ),
    ],
  },
  play: afterSteps(1 + ids.length),
});
export const DefensesOne = defenses("shield");
export const DefensesThree = defenses("shield", "reverse", "deflect");

export const AfterMiss: Story = {
  args: {
    setup: { hand: [up("second-chance")] },
    steps: [silently(act({ type: "callLetter", letter: "S" }))],
  },
  play: afterSteps(1),
};
export const PickXRay: Story = {
  args: { steps: [openXRay] },
  play: afterSteps(1),
};
export const PickBannedLetter: Story = {
  args: {
    setup: { hand: [up("banned-letter")] },
    steps: [
      silently(
        act({ type: "playCard", player: "nina", card: "banned-letter" }),
      ),
    ],
  },
  play: afterSteps(1),
};
export const PickTarget: Story = {
  args: {
    setup: { hand: [up("block")] },
    steps: [silently(act({ type: "playCard", player: "nina", card: "block" }))],
  },
  play: afterSteps(1),
};

/** How far the card on its way turns, `seconds` into its scene. */
const turned = (root: HTMLElement, face: HTMLElement, seconds: number) => {
  seek(root, seconds);
  return Number(getComputedStyle(face).getPropertyValue("--idle-card"));
};
/** Turning by `at`, and flat from when it lands. The rest of the stage is still. */
const lands =
  (at: number, land: number): Story["play"] =>
  async ({ canvasElement: root }) => {
    await next(root);
    await soon(() => expect(playing(root)).not.toBeNull());
    const flying = moving(playing(root)!.parentElement!, "idle-shown").at(-1)!;
    await expect(turned(root, flying, 0)).toBe(0);
    await expect(turned(root, flying, at)).toBeCloseTo(1, 3);
    await expect(turned(root, flying, land)).toBeCloseTo(0, 3);
    seek(root, 0);
    await settles(0, 0, 0, 0);
  };
const earns =
  (held: HeldCard): Step =>
  (state) => ({
    ...state,
    players: state.players.map((p) =>
      p.id === "nina" ? { ...p, hand: [...p.hand, held] } : p,
    ),
    events: [
      {
        id: 1,
        kind: "cardEarned",
        player: "nina",
        card: held.card,
        source: "prize",
        waits: false,
      },
    ],
  });
const oneCard = { hand: [up("block")] };
export const CardLandsEarned: Story = {
  args: { setup: oneCard, steps: [earns(up("x-ray"))] },
  play: lands(2.65, 3.7),
};
/** At the same time, though it never turned over. */
export const CardLandsEarnedFaceDown: Story = {
  args: { setup: oneCard, steps: [earns(down("shield"))] },
  play: lands(2.65, 3.7),
};
/** In the shop, with no turn on. */
export const CardLandsBought: Story = {
  args: {
    setup: oneCard,
    steps: [
      (state, now) => ({
        ...startTimer(
          {
            ...earns(up("x-ray"))(state, now),
            turn: null,
            turnTimer: null,
            phase: {
              kind: "shop",
              order: ["nina", "bia"],
              index: 0,
              option: null,
              bought: "uncommon",
            },
          },
          "countdown",
          { kind: "shop", owner: null, durationMs: 15_000 },
          now,
        ),
        events: [
          {
            id: 1,
            kind: "shopBought",
            player: "nina",
            option: "uncommon",
            discarded: null,
            discardedIndex: null,
          },
          {
            id: 2,
            kind: "cardEarned",
            player: "nina",
            card: "x-ray",
            source: "shop",
            waits: false,
          },
        ],
      }),
    ],
  },
  play: lands(2.2, 4.4),
};
/** It leaves its pick turning, and is flat 0.5 s later, when it lands. */
export const CardLandsCancelled: Story = {
  args: { steps: [openXRay, cancelXRay] },
  play: async ({ canvasElement: root }) => {
    await next(root);
    await shows(root, 1);
    await next(root);
    const flying = root.querySelector('[data-part="flying-card"]')!;
    await expect(moving(flying, "idle-shown")).toHaveLength(1);
    await expect(amount("card")).toBeGreaterThan(0.9);
    await expect(settlingTime("card")).toBe(550);
    for (const change of document.documentElement.getAnimations())
      change.currentTime = 500;
    await expect(amount("card")).toBeLessThan(0.01);
  },
};

// ---------- The title screen, the podium and the shop

/** The light turns the hand and the word on too, with none on these screens. */
const lit = (card: number) => settles(1, 1, 1, card);

const jumps = fn();
/** Still through the intro. A key jumps to its end, and only the next one reaches the screen. */
export const TitleScreen: Story = {
  render: () => (
    <div className="h-225 w-360">
      <StartupIntro mode="notebook" onPlay={fn()} />
    </div>
  ),
  beforeEach: () => {
    jumps.mockClear();
    window.addEventListener("keydown", jumps);
    return () => window.removeEventListener("keydown", jumps);
  },
  play: async ({ canvasElement: root }) => {
    await expect(playing(root)).not.toBeNull();
    await settles(0, 0, 0, 0);
    await userEvent.keyboard("{Enter}");
    await expect(jumps).not.toHaveBeenCalled();
    await expect(playing(root)).toBeNull();
    await lit(1);
    await userEvent.keyboard("{Enter}");
    await expect(jumps).toHaveBeenCalledTimes(1);

    await expect(moving(root, "idle-drift")).toHaveLength(2);
    await expect(moving(root, "idle-light")).toHaveLength(1);
    const card = moving(root, "idle-title")[0]!;
    await expect(poseAt(card, 0, anglesOf).side).toBeCloseTo(-9, 1);
    await expect(poseAt(card, 2.25, anglesOf).up).toBeCloseTo(5, 1);
  },
};
/** The TV has no key: it starts by itself. */
export const TitleScreenTv: Story = {
  render: () => (
    <div className="h-270 w-480">
      <StartupIntro mode="tv" />
    </div>
  ),
  play: async ({ canvasElement: root }) => {
    await soon(() => expect(playing(root)).toBeNull());
    await lit(1);
  },
};

const podium =
  (...scores: number[]): Step =>
  (state) => ({
    ...state,
    turn: null,
    turnTimer: null,
    phase: { kind: "podium", winners: [] },
    players: state.players.map((p, i) => ({ ...p, score: scores[i]! })),
    events: [],
  });
/** Only the winners: the light on the top and the body, and the glow behind. */
const wins =
  (winners: number): Story["play"] =>
  async ({ canvasElement: root }) => {
    await next(root);
    await lit(0);
    const row = moving(root, "idle-halo")[0]!.closest(".isolate")!;
    await expect(moving(row, "idle-halo")).toHaveLength(winners);
    await expect(moving(row, "idle-light")).toHaveLength(2 * winners);
    await expect(loopsOf(row)).toHaveLength(3 * winners);
  };
export const PodiumWinner: Story = {
  args: { steps: [podium(52, 41, 33)] },
  play: wins(1),
};
export const PodiumTie: Story = {
  args: { steps: [podium(52, 52, 33)] },
  play: wins(2),
};

const shopping =
  (score: number, option: ShopOption | null = null): Step =>
  (state, now) =>
    startTimer(
      {
        ...state,
        turn: null,
        turnTimer: null,
        phase: { kind: "shop", order: ["nina", "bia"], index: 0, option },
        players: state.players.map((p) => ({ ...p, score })),
        events: [],
      },
      "countdown",
      { kind: "shop", owner: null, durationMs: 15_000 },
      now,
    );
const optionsOf = (root: Element) =>
  (["defense", "common", "uncommon", "rare"] as const).filter((o) =>
    moving(root, "idle-shown").some((el) =>
      el.closest(
        `[aria-label="${t(o === "defense" ? "i18n-cards.faceDown.label" : `ui-card.back.${o}`)}"]`,
      ),
    ),
  );
// On the single screen: the TV has no shop yet (wire-shop).
/** Each card for sale turns with its price tag on it, and only Rara glows. */
export const ShopForSale: Story = {
  args: {
    setup: { hand: [up("block")] },
    steps: [shopping(17)],
    single: true,
  },
  play: async ({ canvasElement: root }) => {
    await next(root);
    await settles(0, 0, 0, 1);
    await expect(optionsOf(root)).toHaveLength(4);
    await expect(moving(root, "idle-glow")).toHaveLength(1);
    // The hand is still
    await expect(moving(root, "idle-shown")).toHaveLength(8);
    const tags = moving(root, "idle-shown").filter(
      (el) => el.getAttribute("role") === "img",
    );
    await expect(tags).toHaveLength(4);
    for (const tag of tags) {
      const card = tag.previousElementSibling as HTMLElement;
      const face = card.firstElementChild as HTMLElement;
      await expect(loopOf(tag)).toEqual(loopOf(face));
      // About the same point, so it never leaves the face
      const [x, y] = getComputedStyle(tag)
        .transformOrigin.split(" ")
        .map(parseFloat);
      await expect(tag.offsetLeft + x!).toBeCloseTo(card.offsetWidth / 2, 0);
      await expect(tag.offsetTop + y!).toBeCloseTo(card.offsetHeight / 2, 0);
    }
  },
};
/** What the buyer can't pay for is still, and a rare back out of reach doesn't glow. */
export const ShopOutOfReach: Story = {
  args: {
    setup: { hand: [up("block")] },
    steps: [shopping(6)],
    single: true,
  },
  play: async ({ canvasElement: root }) => {
    await next(root);
    await settles(0, 0, 0, 1);
    await expect(optionsOf(root)).toEqual(["defense", "common", "uncommon"]);
    await expect(moving(root, "idle-glow")).toHaveLength(0);
  },
};
/** The hand floats with its marks while one has to go, and only the card chosen turns. */
const discards: Story["play"] = async ({ canvasElement: root }) => {
  await next(root);
  await settles(0, 0, 0, 1);
  await next(root);
  await settles(0, 1, 0, 1);
  await expect(optionsOf(root)).toEqual(["uncommon"]);
  const shop = root.querySelector("[data-discarding]")!;
  const floats = moving(shop, "idle-float");
  await expect(floats).toHaveLength(6);
  for (let i = 0; i < 6; i += 2)
    await expect(loopOf(floats[i + 1]!)).toEqual(
      loopOf(floats[i]!).filter((loop) => loop.name === "idle-float"),
    );
  await next(root);
  await settles(0, 0, 0, 1);
};
export const ShopDiscard: Story = {
  args: {
    steps: [shopping(17), shopping(17, "uncommon"), pause(true)],
    single: true,
  },
  play: discards,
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
