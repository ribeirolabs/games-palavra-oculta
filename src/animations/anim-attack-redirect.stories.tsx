import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { AttackCountdown } from "../components/AttackCountdown/AttackCountdown";
import { Stage } from "../components/Stage/Stage";
import { TargetPicker } from "../components/TargetPicker/TargetPicker";
import { startAttack } from "../engine/reaction";
import { reduce } from "../engine/reduce";
import type {
  ActionInput,
  Attack,
  CardId,
  GameState,
  HeldCard,
  PublicView,
} from "../engine/types";
import { publicView } from "../engine/view";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { t } from "../i18n";
import { AnimationLayer } from ".";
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
  /** Actions after Nina's Block on Davi, through the real engine. */
  actions: ActionInput[];
}

/** The view after the last action, whose events end in the redirect. */
function viewAfter({ hands, names = {}, actions }: Setup): PublicView {
  const ids = ["nina", "davi", "bia"] as const;
  const start = makeState({
    players: ids.map((id) =>
      makePlayer(id, {
        name: names[id] ?? id[0]!.toUpperCase() + id.slice(1),
        hand: hands[id] ?? [],
      }),
    ),
    round: makeRound({ word: "abacaxi", revealed: [0, 3], prizePosition: 5 }),
    turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 1 },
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

function Replay({ width = 1920, height = 1080, ...setup }: Setup & Size) {
  const [view] = useState(() => viewAfter(setup));
  const [run, setRun] = useState(0);
  const [done, setDone] = useState(false);
  const event = view.events.find((e) => e.kind === "attackRedirected");
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setDone(false);
          setRun(run + 1);
        }}
      >
        Replay
      </button>{" "}
      {done && "done"}
      <main className="relative" style={{ width, height }}>
        <Stage
          players={null}
          word={null}
          info={null}
          footer={null}
          overlay={<After view={view} />}
        />
        <AnimationLayer>
          {event && !done && (
            <AttackRedirectAnimation
              key={run}
              event={event}
              view={view}
              onDone={() => setDone(true)}
            />
          )}
        </AnimationLayer>
      </main>
    </div>
  );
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

/** Davi holds Reverse and Shield: Shield stays and goes with the copy. */
export const TwoDefenses: Story = {
  args: {
    hands: { nina: [down("shield")], davi: [up("reverse"), up("shield")] },
    actions: [{ type: "playDefense", card: "reverse" }],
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

/** A 21:9 window: the stage widens; the copies must reach its sides. */
export const Wide2560: Story = {
  args: { ...Reverse.args, width: 2560, height: 1080 },
};

/** A 4:3 window: the stage grows taller; parts on the footer sit lower. */
export const Tall1440x1080: Story = {
  args: { ...Reverse.args, width: 1440, height: 1080 },
};
