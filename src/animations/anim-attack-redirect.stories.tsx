import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { AttackCountdown } from "../components/AttackCountdown/AttackCountdown";
import { PlayerPanel, PlayerRow } from "../components/PlayerPanel/PlayerPanel";
import { Stage } from "../components/Stage/Stage";
import { TargetPicker } from "../components/TargetPicker/TargetPicker";
import { startAttack } from "../engine/reaction";
import { defenses } from "../engine/deck";
import { reduce } from "../engine/reduce";
import type {
  ActionInput,
  ActiveEffect,
  Attack,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
  PublicView,
} from "../engine/types";
import { publicView } from "../engine/view";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { t } from "../i18n";
import { AnimationLayer } from ".";
import AttackDefendAnimation from "./anim-attack-defend";
import AttackRedirectAnimation from "./anim-attack-redirect";

// Developer text, not game text.

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

const meta0 = { now: 0, seed: 1 };

interface Setup {
  hands: Partial<Record<"nina" | "davi" | "bia", HeldCard[]>>;
  names?: Partial<Record<"nina" | "davi" | "bia", string>>;
  /** Who is in the game; all three by default. */
  players?: ("nina" | "davi" | "bia")[];
  effects?: ActiveEffect[];
  /** Actions after Nina's Block on Davi, through the real engine. */
  actions: ActionInput[];
}

/** The view after the last action, whose events end in the redirect. */
function viewAfter({
  hands,
  names = {},
  players = ["nina", "davi", "bia"],
  effects = [],
  actions,
}: Setup): PublicView {
  const start = makeState({
    players: players.map((id) =>
      makePlayer(id, {
        name: names[id] ?? id[0]!.toUpperCase() + id.slice(1),
        hand: hands[id] ?? [],
      }),
    ),
    round: makeRound({ word: "abacaxi", revealed: [0, 3], prizePosition: 5 }),
    turn: { player: "nina" },
    effects,
  });
  const attack: Attack = {
    card: "block",
    from: "nina",
    target: "davi",
    chain: [],
  };
  const state = actions.reduce<GameState>(
    (s, action) => reduce(s, { ...action, ...meta0 }),
    startAttack(start, attack, meta0),
  );
  return publicView(state);
}

/** The moment the redirect leads to, as the screens will draw it. */
function After({ view }: { view: PublicView }) {
  const { phase } = view;
  if (phase.kind === "reaction" && view.countdown)
    return (
      <AttackCountdown
        attack={phase.attack}
        players={view.players}
        countdown={view.countdown}
        turnTimer={view.turnTimer}
        now={0}
        tiles={view.tiles}
        prizePosition={view.prizePosition}
      />
    );
  if (phase.kind === "choosingRedirectTarget")
    return (
      <TargetPicker
        card="deflect"
        chooser={phase.attack.target}
        redirect
        players={view.players}
        nextPlayer={view.nextPlayer}
        tiles={view.tiles}
        prizePosition={view.prizePosition}
        turnTimer={view.turnTimer}
        now={0}
      />
    );
  return null;
}

/** The window: 1920×1080 by default, wider or taller to check the fit. */
interface Size {
  width?: number;
  height?: number;
}

interface Frame extends Size {
  /** Play the hit that follows too, on the players row it flies to. */
  thenHit?: boolean;
}

function Replay({
  width = 1920,
  height = 1080,
  thenHit = false,
  ...setup
}: Setup & Frame) {
  const [view] = useState(() => viewAfter(setup));
  const [run, setRun] = useState(0);
  const [redirected, setRedirected] = useState(false);
  const [landed, setLanded] = useState(false);
  const done = redirected && (landed || !thenHit);
  const event = view.events.find((e) => e.kind === "attackRedirected");
  const hit = view.events.find((e) => e.kind === "attackHit");
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setRedirected(false);
          setLanded(false);
          setRun(run + 1);
        }}
      >
        Replay
      </button>{" "}
      {done && "done"}
      <main className="relative" style={{ width, height }}>
        <Stage
          players={
            thenHit && (
              <PlayerRow>
                {view.players.map((player) => (
                  <PlayerPanel
                    key={player.id}
                    player={player}
                    layout="tv"
                    maxWrongLetters={null}
                  />
                ))}
              </PlayerRow>
            )
          }
          word={null}
          info={null}
          footer={null}
          overlay={!thenHit && <After view={view} />}
        />
        <AnimationLayer>
          {event && !redirected && (
            <AttackRedirectAnimation
              key={run}
              event={event}
              view={view}
              onDone={() => setRedirected(true)}
            />
          )}
          {hit && redirected && !done && (
            <AttackDefendAnimation
              event={hit}
              view={view}
              onDone={() => setLanded(true)}
            />
          )}
        </AnimationLayer>
      </main>
    </div>
  );
}

/**
 * The defenses the copy draws end with `ids`, in order. The copy is the last
 * region, inside the hidden animation layer; the tail skips the used card on
 * the attack side of a chain.
 */
async function expectCopyOrder(canvas: HTMLElement, ids: DefenseCardId[]) {
  const region = await waitFor(() => {
    const last = [...canvas.querySelectorAll('[role="region"]')].at(-1);
    expect(last?.closest('[aria-hidden="true"]')).not.toBeNull();
    return last!;
  });
  const names = defenses.map((id) => t(`i18n-cards.${id}.name`));
  const shown = [...region.querySelectorAll('[role="group"]')]
    .map((g) => g.getAttribute("aria-label") ?? "")
    .filter((label) => names.includes(label));
  await expect(shown.slice(-ids.length)).toEqual(
    ids.map((id) => t(`i18n-cards.${id}.name`)),
  );
}

/**
 * Where the copy leaves the attack and the Deflect is where the countdown
 * under it draws them. Finishes the animations in one go, before `onDone`.
 */
async function expectLanding(canvas: HTMLElement) {
  const boxes = await waitFor(() => {
    const regions = [...canvas.querySelectorAll('[role="region"]')];
    expect(regions).toHaveLength(2);
    const [under, copy] = regions;
    copy!
      .closest('[aria-hidden="true"]')!
      .getAnimations({ subtree: true })
      // An idle loop never ends.
      .filter((animation) => !(animation instanceof CSSAnimation))
      .forEach((animation) => animation.finish());
    return (["block", "deflect"] as const).map((id) =>
      [under, copy].map((region) =>
        region!
          .querySelector(
            `[role="group"][aria-label="${t(`i18n-cards.${id}.name`)}"]`,
          )!
          .getBoundingClientRect(),
      ),
    );
  });
  for (const [under, copy] of boxes)
    for (const side of ["left", "top", "right", "bottom"] as const)
      await expect(Math.abs(copy![side] - under![side])).toBeLessThan(2);
}

const meta = {
  title: "Animations/AttackRedirect",
  component: Replay,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Replay>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nina's Block on Davi, who reverses it; Nina holds Shield. */
export const Reverse: Story = {
  args: {
    hands: { nina: [down("shield")], davi: [up("reverse")] },
    actions: [{ type: "playDefense", card: "reverse" }],
  },
};

/** Nina holds no defense: the attack card stays for the hit. */
export const ReverseIntoNoDefense: Story = {
  args: {
    hands: { davi: [up("reverse")] },
    actions: [{ type: "playDefense", card: "reverse" }],
  },
};

/** Davi deflects; the target list is under it. */
export const Deflect: Story = {
  args: {
    hands: { davi: [up("deflect")] },
    actions: [{ type: "playDefense", card: "deflect" }],
  },
};

/** Davi deflects to Bia, who reverses it back to Davi: the copy starts mirrored. */
export const ReverseAfterDeflect: Story = {
  args: {
    hands: {
      davi: [up("deflect"), down("shield")],
      bia: [down("reverse")],
    },
    actions: [
      { type: "playDefense", card: "deflect" },
      { type: "chooseRedirectTarget", target: "bia" },
      { type: "playDefense", card: "reverse" },
    ],
  },
};

/** Davi holds Reverse, then Shield: the copy keeps that order. */
export const TwoDefenses: Story = {
  args: {
    hands: { nina: [down("shield")], davi: [up("reverse"), up("shield")] },
    actions: [{ type: "playDefense", card: "reverse" }],
  },
  play: ({ canvasElement }) =>
    expectCopyOrder(canvasElement, ["reverse", "shield"]),
};

/** Davi holds Deflect, then Shield, and deflects: the copy keeps that order. */
export const DeflectTwoDefenses: Story = {
  args: {
    hands: { davi: [up("deflect"), up("shield")] },
    actions: [{ type: "playDefense", card: "deflect" }],
  },
  play: ({ canvasElement }) =>
    expectCopyOrder(canvasElement, ["deflect", "shield"]),
};

/**
 * Davi reverses, and Nina reverses it back: the copy is mirrored, and the
 * moving Reverse is Nina's, not the used one in the attack's tilt.
 */
export const ReverseAnsweredWithReverse: Story = {
  args: {
    hands: {
      nina: [down("reverse"), down("shield")],
      davi: [up("reverse")],
    },
    actions: [
      { type: "playDefense", card: "reverse" },
      { type: "playDefense", card: "reverse" },
    ],
  },
  play: async ({ canvasElement }) => {
    await expectCopyOrder(canvasElement, ["reverse", "shield"]);
    const region = [...canvasElement.querySelectorAll('[role="region"]')].at(
      -1,
    )!;
    // The used Reverse in the attack's tilt only fades; the moving one is
    // the defense, outside that tilt.
    const label = (id: CardId) =>
      `[role="group"][aria-label="${t(`i18n-cards.${id}.name`)}"]`;
    const tilt = region.querySelector(label("block"))?.parentElement;
    const moved = [...region.querySelectorAll(label("reverse"))].filter((g) =>
      g.parentElement
        ?.getAnimations()
        .some(
          (a) =>
            a.effect instanceof KeyframeEffect &&
            a.effect.getKeyframes().some((k) => "translate" in k),
        ),
    );
    await expect(moved).toHaveLength(1);
    await expect(tilt?.contains(moved[0]!)).toBe(false);
  },
};

/** Bia's face-down defense never reaches the DOM. */
export const FaceDownElsewhere: Story = {
  args: {
    hands: {
      nina: [down("shield")],
      davi: [up("reverse")],
      bia: [down("capture")],
    },
    actions: [{ type: "playDefense", card: "reverse" }],
  },
  play: async ({ canvasElement }) => {
    const capture = `[aria-label="${t("i18n-cards.capture.name")}"]`;
    await expect(canvasElement.querySelector(capture)).toBeNull();
    await waitFor(() => expect(canvasElement.textContent).toContain("done"), {
      timeout: 4000,
    });
    await expect(canvasElement.querySelector(capture)).toBeNull();
  },
};

export const LongNames: Story = {
  args: {
    hands: { nina: [down("shield")], davi: [up("reverse")] },
    names: {
      nina: "Maria Eduarda Albuquerque",
      davi: "João Pedro Figueiredo",
    },
    actions: [{ type: "playDefense", card: "reverse" }],
  },
};

export const DeflectLongNames: Story = {
  args: {
    hands: { davi: [up("deflect")] },
    names: {
      nina: "Maria Eduarda Albuquerque",
      davi: "João Pedro Figueiredo",
    },
    actions: [{ type: "playDefense", card: "deflect" }],
  },
};

/** Nina and Davi only: the deflected Block falls back on Nina, who holds Shield. */
export const DeflectFallback: Story = {
  args: {
    players: ["nina", "davi"],
    hands: { nina: [down("shield")], davi: [up("deflect")] },
    actions: [{ type: "playDefense", card: "deflect" }],
  },
  play: ({ canvasElement }) => expectLanding(canvasElement),
};

/** Nina holds no defense: the attack falls back in, then flies to her name. */
export const DeflectFallbackIntoHit: Story = {
  args: {
    players: ["nina", "davi"],
    hands: { davi: [up("deflect")] },
    actions: [{ type: "playDefense", card: "deflect" }],
    thenHit: true,
  },
  play: ({ canvasElement }) =>
    waitFor(() => expect(canvasElement.textContent).toContain("done"), {
      timeout: 5000,
    }),
};

/** Davi reverses, Nina deflects, and Davi holds nothing more: it hits him. */
export const DeflectFallbackInAChainIntoHit: Story = {
  args: {
    players: ["nina", "davi"],
    hands: { nina: [down("deflect")], davi: [up("reverse")] },
    actions: [
      { type: "playDefense", card: "reverse" },
      { type: "playDefense", card: "deflect" },
    ],
    thenHit: true,
  },
  play: ({ canvasElement }) =>
    waitFor(() => expect(canvasElement.textContent).toContain("done"), {
      timeout: 5000,
    }),
};

/** Davi's Shield fades before the attack lands where it was. */
export const DeflectFallbackTwoDefenses: Story = {
  args: {
    players: ["nina", "davi"],
    hands: { nina: [down("shield")], davi: [up("deflect"), up("shield")] },
    actions: [{ type: "playDefense", card: "deflect" }],
  },
};

/**
 * Davi reverses, Nina deflects it and it falls back on Davi, who holds Shield:
 * the used Reverse is gone before the attack comes back in.
 */
export const DeflectFallbackInAChain: Story = {
  args: {
    players: ["nina", "davi"],
    hands: {
      nina: [down("deflect")],
      davi: [up("reverse"), down("shield")],
    },
    actions: [
      { type: "playDefense", card: "reverse" },
      { type: "playDefense", card: "deflect" },
    ],
  },
  play: ({ canvasElement }) => expectLanding(canvasElement),
};

/** Bia is already blocked, so only Nina can take it. */
export const DeflectFallbackThreePlayers: Story = {
  args: {
    hands: { nina: [down("shield")], davi: [up("deflect")] },
    effects: [
      {
        id: 0,
        card: "block",
        from: "nina",
        on: "bia",
        sinceRound: 1,
        spent: false,
      },
    ],
    actions: [{ type: "playDefense", card: "deflect" }],
  },
  play: ({ canvasElement }) => expectLanding(canvasElement),
};

/** A 21:9 window: the stage widens; the copies must reach its sides. */
export const Wide2560: Story = {
  args: { ...Reverse.args, width: 2560, height: 1080 },
};

/** A 4:3 window: the stage grows taller; parts on the footer sit lower. */
export const Tall1440x1080: Story = {
  args: { ...Reverse.args, width: 1440, height: 1080 },
};
