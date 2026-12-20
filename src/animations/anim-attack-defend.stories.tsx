import type { Meta, StoryObj } from "@storybook/react-vite";
import { useCallback, useState } from "react";
import { expect, waitFor } from "storybook/test";

import { PlayerPanel, PlayerRow } from "../components/PlayerPanel/PlayerPanel";
import { RoundInfo } from "../components/RoundInfo/RoundInfo";
import { Stage } from "../components/Stage/Stage";
import { StageFooter } from "../components/StageFooter/StageFooter";
import { WordBoard } from "../components/WordBoard/WordBoard";
import { defenses } from "../engine/deck";
import type {
  ActionInput,
  Attack,
  CardId,
  DefenseCardId,
  HeldCard,
  PublicGameEvent,
  PublicView,
} from "../engine/types";
import { publicView } from "../engine/view";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { t } from "../i18n";
import { AnimationLayer } from ".";
import AttackDefendAnimation from "./anim-attack-defend";

// Developer text, not game text.

/** The stage after the event, as the TV draws it, without its moments. */
function TvStage({ view }: { view: PublicView }) {
  const current = view.turn?.player ?? null;
  return (
    <Stage
      players={
        <PlayerRow>
          {view.players.map((player) => (
            <PlayerPanel
              key={player.id}
              player={player}
              layout="tv"
              role={player.id === current ? "current" : undefined}
              maxWrongLetters={view.settings.maxWrongLetters}
            />
          ))}
        </PlayerRow>
      }
      word={
        <WordBoard
          look="stage"
          tiles={view.tiles}
          prizePosition={view.prizePosition}
        />
      }
      info={
        <RoundInfo
          hint={null}
          round={view.roundNumber}
          gameEnd={view.settings.gameEnd}
          worth={view.wordValue}
        />
      }
      footer={
        <StageFooter
          letters={view.letters}
          hand={view.players.find((p) => p.id === current)?.hand ?? []}
        />
      }
    />
  );
}

function Replay({ view }: { view: PublicView }) {
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(true);
  const onDone = useCallback(() => setPlaying(false), []);
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setRun(run + 1);
          setPlaying(true);
        }}
      >
        Replay
      </button>
      <main className="relative h-[1080px] w-[1920px]">
        <TvStage view={view} />
        <AnimationLayer>
          {playing && (
            <AttackDefendAnimation
              key={run}
              event={view.events[0]!}
              view={view}
              onDone={onDone}
            />
          )}
        </AnimationLayer>
      </main>
    </div>
  );
}

const up = (card: CardId, roundsLeft: number | null = null): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

const defaultNames: Record<string, string> = {
  nina: "Nina",
  davi: "Davi",
  bia: "Bia",
};

interface Setup {
  attack?: Partial<Attack>;
  /** Absent for a hit. */
  defense?: DefenseCardId;
  /** The slot the defense was played from; absent: after the hand. */
  index?: number;
  lastAction: ActionInput["type"];
  /** Hands after the event. */
  hands?: Partial<Record<string, HeldCard[]>>;
  names?: Partial<Record<string, string>>;
  ids?: string[];
}

/**
 * The view after the event, with the event put in by hand: the attack cards
 * that emit them are other tasks. A hit's mark is set on the target the same way,
 * and Pressure on Nina, who plays, leaves her 5 seconds.
 */
function after({
  attack: partial,
  defense,
  index,
  lastAction,
  hands = {},
  names = {},
  ids = ["nina", "davi", "bia"],
}: Setup): { view: PublicView } {
  const attack: Attack = {
    card: "block",
    from: "nina",
    target: "davi",
    chain: [],
    ...partial,
  };
  const cut = attack.card === "pressure" && attack.target === "nina";
  const view = publicView(
    makeState({
      players: ids.map((id) =>
        makePlayer(id, {
          name: names[id] ?? defaultNames[id] ?? id,
          hand: hands[id] ?? [],
          score: 12,
        }),
      ),
      round: makeRound({
        word: "abacaxi",
        revealed: [0, 3],
        prizePosition: 5,
      }),
      turn: { player: "nina", lettersCalled: 1, guesses: 0, cardsPlayed: 1 },
      turnTimer: {
        id: "turn",
        kind: "turn",
        owner: "nina",
        durationMs: cut ? 5000 : 60000,
        endsAt: null,
        remainingMs: cut ? 5000 : 45000,
      },
    }),
  );
  const event: PublicGameEvent = defense
    ? { id: 1, kind: "attackDefended", attack, defense, index }
    : { id: 1, kind: "attackHit", attack };
  return {
    view: {
      ...view,
      events: [event],
      lastActionType: lastAction,
      players: view.players.map((p) =>
        p.id === attack.target && !defense
          ? {
              ...p,
              blocked: attack.card === "block",
              cursed: attack.card === "curse",
              tolled: attack.card === "toll",
              pressured: attack.card === "pressure",
            }
          : p,
      ),
    },
  };
}

/**
 * The defenses the copy draws end with `ids`, in order. The copy is the last
 * region, inside the hidden animation layer.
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

const meta = {
  title: "Animations/AttackDefend",
  component: Replay,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Replay>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nina's Block on Davi, who holds Shield: the reference. */
export const Shield: Story = {
  args: after({ defense: "shield", lastAction: "playDefense" }),
};

/** Deflect stays in its place and goes with the copy. */
export const ShieldTwoDefenses: Story = {
  args: after({
    defense: "shield",
    lastAction: "playDefense",
    hands: { davi: [up("deflect")] },
  }),
};

/** Davi played Shield from before Deflect: the copy keeps that order. */
export const ShieldFirstOfTwo: Story = {
  args: after({
    defense: "shield",
    index: 0,
    lastAction: "playDefense",
    hands: { davi: [up("deflect")] },
  }),
  play: ({ canvasElement }) =>
    expectCopyOrder(canvasElement, ["shield", "deflect"]),
};

/** Davi played Capture from before Shield: the copy keeps that order. */
export const CaptureTwoDefenses: Story = {
  args: after({
    attack: { card: "toll", roundsLeft: 2 },
    defense: "capture",
    index: 0,
    lastAction: "playDefense",
    hands: { davi: [up("shield"), up("toll", 2)] },
  }),
  play: ({ canvasElement }) =>
    expectCopyOrder(canvasElement, ["capture", "shield"]),
};

/** Davi reversed it to Nina, who shields: the copy is mirrored. */
export const ShieldInAChain: Story = {
  args: after({
    attack: {
      target: "nina",
      chain: [{ by: "davi", defense: "reverse", to: "nina" }],
    },
    defense: "shield",
    lastAction: "playDefense",
  }),
};

/** A rare Toll, captured by Davi, who now holds it. */
export const Capture: Story = {
  args: after({
    attack: { card: "toll", roundsLeft: 2 },
    defense: "capture",
    lastAction: "playDefense",
    hands: { davi: [up("toll", 2)] },
  }),
};

/** Davi held Reverse and let it through: the card lands on the Block mark, which pops. */
export const HitAfterCountdown: Story = {
  args: after({
    lastAction: "letAttackThrough",
    hands: { davi: [up("reverse")] },
  }),
};

/** The same with a Curse: the card lands on its mark. */
export const CurseAfterCountdown: Story = {
  args: after({
    attack: { card: "curse" },
    lastAction: "letAttackThrough",
    hands: { davi: [up("reverse")] },
  }),
};

/** Bia's Pressure on Nina, who held Reverse and let it through: 5 seconds show from the start. */
export const PressureAfterCountdown: Story = {
  args: after({
    attack: { card: "pressure", from: "bia", target: "nina" },
    lastAction: "letAttackThrough",
    hands: { nina: [up("reverse")] },
  }),
};

/** Davi's Pressure on Bia, out of turn: no duel, the card lands on the mark, which pops. */
export const PressureNoCountdown: Story = {
  args: after({
    attack: { card: "pressure", from: "davi", target: "bia" },
    lastAction: "chooseTarget",
  }),
};

/** Toll on Bia, who holds no defense: the card lands on the Toll mark, which pops. */
export const TollNoCountdown: Story = {
  args: after({
    attack: { card: "toll", target: "bia", roundsLeft: 2 },
    lastAction: "playCard",
  }),
};

/** Card Steal leaves no mark: the card lands on the name. */
export const HitWithoutMark: Story = {
  args: after({
    attack: { card: "card-steal", target: "bia" },
    lastAction: "playCard",
  }),
};

export const HitTwoDefenses: Story = {
  args: after({
    lastAction: "letAttackThrough",
    hands: { davi: [up("reverse"), up("deflect")] },
  }),
};

/** Curse on Bia, who holds no defense: no duel, the card lands on the Curse mark, which pops. */
export const HitNoCountdown: Story = {
  args: after({
    attack: { card: "curse", target: "bia" },
    lastAction: "playCard",
  }),
};

/** Davi reversed it to Nina, who had no defense: the card starts on the right. */
export const HitAfterReverse: Story = {
  args: after({
    attack: {
      target: "nina",
      chain: [{ by: "davi", defense: "reverse", to: "nina" }],
    },
    lastAction: "playDefense",
  }),
};

/** Davi's Deflect fell back on Nina, who had no defense: the card starts on the right. */
export const HitAfterDeflect: Story = {
  args: after({
    attack: {
      target: "nina",
      chain: [{ by: "davi", defense: "deflect", to: "nina" }],
    },
    lastAction: "playDefense",
  }),
};

/** Davi picked Nina, who attacked and had no defense: the card leaves the target list, on the left. */
export const HitAfterDeflectPick: Story = {
  args: after({
    attack: {
      target: "nina",
      chain: [{ by: "davi", defense: "deflect", to: "nina" }],
    },
    lastAction: "chooseRedirectTarget",
  }),
};

/** Bia's face-down Capture never reaches the screen, in the copy or the stage. */
export const FaceDownElsewhere: Story = {
  args: after({
    defense: "shield",
    lastAction: "playDefense",
    hands: { bia: [down("capture")] },
  }),
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.querySelector('[role="region"]')).not.toBeNull(),
    );
    await expect(
      canvasElement.querySelector('[aria-label="Captura"]'),
    ).toBeNull();
    await expect(canvasElement.textContent).not.toContain("Captura");
  },
};

export const LongNames: Story = {
  args: after({
    defense: "shield",
    lastAction: "playDefense",
    names: {
      nina: "Maria Eduarda Fernandes",
      davi: "Davi Albuquerque Monteiro",
    },
  }),
};

/** In a chain the text mirrors, so a long name stays clear of the shield. */
export const LongNamesInAChain: Story = {
  args: after({
    attack: {
      target: "nina",
      chain: [{ by: "davi", defense: "reverse", to: "nina" }],
    },
    defense: "shield",
    lastAction: "playDefense",
    names: { nina: "Maria Eduarda Fernandes" },
  }),
};

/** The card finds a small panel. */
export const EightPlayers: Story = {
  args: after({
    attack: { card: "block", target: "g" },
    lastAction: "playCard",
    ids: ["nina", "davi", "bia", "d", "e", "f", "g", "h"],
    names: { d: "Lia", e: "Rui", f: "Teo", g: "Ana", h: "Gil" },
  }),
};
