import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode, useMemo, useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { reduce } from "../engine/reduce";
import type { ActionInput, GameState, Letter } from "../engine/types";
import { hostView } from "../engine/view";
import { doubleGame } from "../fixtures/anim-double";
import type { Cue } from "../sounds/cues";
import { restore } from "../storage/history";
import { useSounds } from "./useSounds";

// Developer text, not game text.

const apply = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: Date.now(), seed: 1 });

function Listener({
  state,
  play,
}: {
  state: GameState;
  play: (cues: Cue[]) => () => void;
}) {
  const view = useMemo(() => hostView(state), [state]);
  useSounds(view, play);
  return null;
}

/** A game whose "aeroporto" lacks E, R and P, and what the hook asks the player for. */
function Demo({ attack = false }: { attack?: boolean }) {
  // The next letter gives a card. In an attack, Nina holds Block and Curse, and Davi a Shield.
  const [state, setState] = useState(() =>
    doubleGame(
      attack
        ? { doubles: 0, streak: 2, hand: ["block", "curse"], defense: "shield" }
        : { doubles: 0, streak: 2, hand: ["double", "extra-life"] },
      "split",
      Date.now(),
    ),
  );
  const [saved, setSaved] = useState<{ state: GameState; at: number }[]>([]);
  const [mounted, setMounted] = useState(true);
  const [log, setLog] = useState<string[]>([]);

  const play = (cues: Cue[]) => {
    const line = cues.map(
      ({ name, at, speed }) => `${name} ${Number(at.toFixed(2))} x${speed}`,
    );
    setLog((l) => [...l, line.join(", ")]);
    return () => setLog((l) => [...l, "stop"]);
  };
  const act = (action: ActionInput) => run(state, action);
  /** Plays an action from `from`, saving the state before for Undo. */
  const run = (from: GameState, action: ActionInput) => {
    setSaved([...saved, { state, at: Date.now() }]);
    setState(apply(from, action));
  };
  const call = (letter: Letter) => act({ type: "callLetter", letter });
  const undo = () => {
    const last = saved.at(-1);
    if (!last) return;
    setSaved(saved.slice(0, -1));
    setState(restore(last, state, Date.now()));
  };
  const menu = () =>
    setState(
      apply(state, {
        type: "setPause",
        reason: "menu",
        paused: !state.pauseReasons.includes("menu"),
      }),
    );

  const buttons: [string, () => void][] = [
    ...(["R", "P", "E", "Z", "X"] as const).map(
      (letter): [string, () => void] => [letter, () => call(letter)],
    ),
    ["Wrong word", () => act({ type: "guessWord", guess: "avião" })],
    ...(["double", "extra-life", "block", "curse"] as const).map(
      (card): [string, () => void] => [
        card,
        () => act({ type: "playCard", player: "nina", card }),
      ],
    ),
    // A pick adds no undo step: undo goes back to before the card.
    ...(["davi", "bia"] as const).map((target): [string, () => void] => [
      `Pick ${target}`,
      () => setState(apply(state, { type: "chooseTarget", target })),
    ]),
    // The Double's details, and Jogar: the closing and the play in one view.
    [
      "Details",
      () =>
        setState(
          apply(state, {
            type: "openCardDetails",
            details: { owner: "nina", index: 0 },
          }),
        ),
    ],
    ["Close", () => setState(apply(state, { type: "closeCardDetails" }))],
    [
      "Jogar",
      () =>
        run(apply(state, { type: "closeCardDetails" }), {
          type: "playCard",
          player: "nina",
          card: "double",
        }),
    ],
    // The streak card waits for Continuar, then goes to the hand.
    [
      "Continue",
      () => {
        const card = state.pendingCards[0];
        const owner = state.players.find((p) => p.id === card?.player);
        if (card && owner)
          act({
            type: "resolveIncomingCard",
            pending: card.id,
            discard: owner.hand.length,
          });
      },
    ],
    ["Menu", menu],
    ["Undo", undo],
    // As another read of the saved game
    ["Again", () => setState(structuredClone(state))],
    ["Mount", () => setMounted(!mounted)],
  ];
  return (
    <div className="flex flex-col gap-2">
      {mounted && (
        <StrictMode>
          <Listener state={state} play={play} />
        </StrictMode>
      )}
      <div className="flex gap-2">
        {buttons.map(([name, onClick]) => (
          <button
            key={name}
            type="button"
            className="rounded border border-iron-440 px-3 py-1"
            onClick={onClick}
          >
            {name}
          </button>
        ))}
      </div>
      <p aria-label="Events">
        {state.events.map((event) => event.kind).join(", ")}
      </p>
      <ol aria-label="Asked" className="list-decimal pl-6">
        {log.map((entry, i) => (
          <li key={i}>{entry}</li>
        ))}
      </ol>
    </div>
  );
}

const meta = {
  title: "Hooks/useSounds",
  component: Demo,
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Clicks a button and checks what it added to the log, and the events it left. */
const steps = (root: HTMLElement) => {
  const page = within(root);
  const log = () =>
    [...page.getByLabelText("Asked").children].map((el) => el.textContent);
  return async (button: string, asked: string[], events?: string) => {
    const before = log();
    await userEvent.click(page.getByRole("button", { name: button }));
    await expect(log()).toEqual([...before, ...asked]);
    if (events !== undefined)
      await expect(page.getByLabelText("Events")).toHaveTextContent(events);
  };
};

const r =
  "letter-right 0.68 x1, card-turn 1 x1, points-up 2.34 x1, card-turn 1.3 x1, points-up 2.64 x1.12, streak-step 2.9 x1.26, streak-full 4.4 x1, card-turn 5.5 x1";
const one = "letter-right 0.68 x1, card-turn 1 x1, points-up 2.34 x1";
const wrong = "letter-wrong 0.75 x1";
const turn = "turn-slide 1.2 x1, turn-change 1.75 x1";

export const Rules: Story = {
  play: async ({ canvasElement }) => {
    const click = steps(canvasElement);
    // The letter that fills the streak plays, then the fanfare of its card.
    await click("R", [r], "letterRevealed, cardEarned");
    await click("Again", []);
    // The menu stops it, and closing it plays nothing.
    await click("Menu", ["stop"], "");
    await click("Menu", []);
    // Undo is silent, and the same letter plays again.
    await click("Undo", []);
    await click("R", [r]);
    await click("Undo", ["stop"]);
    await click("R", [r]);
    // The card waits for Continuar: another letter is refused until then.
    await click("P", []);
    // Continuar stops the fanfare, and plays nothing itself.
    await click("Continue", ["stop"]);
    await click("P", [`${one}, streak-step 2.6 x1`]);
    // The letter that ends the round plays, with no diamond, then the round's
    // end: its title, the pedestals changing places and the last-place card.
    const end =
      "round-end 4.5 x1, turn-slide 7.12 x1, turn-change 7.67 x1, card-free 8.87 x1";
    await click("E", ["stop", `${one}, ${end}`], "letterRevealed, roundEnded");
    await click("Undo", ["stop"]);
    await click("Z", [wrong, turn]);
    // Unmounting stops both, and events seen on mount are silent.
    await click("Mount", ["stop", "stop"], "letterMissed");
    await click("Mount", []);
    await click("Again", []);
  },
};

export const TurnChange: Story = {
  play: async ({ canvasElement }) => {
    const click = steps(canvasElement);
    await click("Z", [wrong, turn]);
    await click("Again", []);
    // Undo stops both, and the turn going back is silent.
    await click("Undo", ["stop", "stop"], "");
    await click("Z", [wrong, turn]);
    // The menu stops the letter only: the plate goes on.
    await click("Menu", ["stop"]);
    await click("Menu", []);
    await click("Undo", ["stop"]);
    // The next turn change replaces one still to come.
    await click("Z", [wrong, turn]);
    await click("X", ["stop", "stop", wrong, turn]);
  },
};

/** A wrong word guess has no event: it sounds once, and the turn passes after it. */
export const WrongWord: Story = {
  play: async ({ canvasElement }) => {
    const click = steps(canvasElement);
    const asked = ["turn-slide 0.6 x1, turn-change 1.15 x1", "word-wrong 0 x1"];
    await click("Wrong word", asked, "");
    await click("Again", []);
    await click("Menu", []);
    await click("Menu", []);
    // Undo stops the turn, and the same guess sounds again.
    await click("Undo", ["stop"]);
    await click("Wrong word", asked);
  },
};

const boost = "card-play 0 x1, boost 0.52 x1";

/** A played card sounds once, whether an event says it (Double) or not (Extra Life). The Double boosts, and Extra Life helps as it lands. */
export const PlayedCard: Story = {
  play: async ({ canvasElement }) => {
    const click = steps(canvasElement);
    for (const [card, asked, events] of [
      ["double", boost, "doublePlayed"],
      ["extra-life", "card-play 0 x1, card-help 0.5 x1", ""],
    ] as const) {
      await click(card, [asked], events);
      await click("Again", []);
      await click("Undo", ["stop"], "");
      await click(card, [asked], events);
      await click("Undo", ["stop"]);
    }
  },
};

/** From its details, the boost waits for the big card to land, also when the closing comes as its own view. */
export const FromDetails: Story = {
  play: async ({ canvasElement }) => {
    const click = steps(canvasElement);
    const landed = "card-play 0 x1, boost 0.84 x1";
    await click("Details", []);
    await click("Jogar", [landed], "doublePlayed");
    await click("Undo", ["stop"], "");
    await click("Details", []);
    await click("Close", []);
    await click("double", [landed]);
    await click("Undo", ["stop"]);
    // A view between the closing and the play: from the hand.
    await click("Details", []);
    await click("Close", []);
    await click("Again", []);
    await click("double", [boost]);
  },
};

export const ReducedMotion: Story = {
  beforeEach: () => {
    const real = window.matchMedia;
    window.matchMedia = (query) =>
      query === "(prefers-reduced-motion: reduce)"
        ? ({ matches: true } as MediaQueryList)
        : real.call(window, query);
    return () => {
      window.matchMedia = real;
    };
  },
  play: async ({ canvasElement }) => {
    const click = steps(canvasElement);
    await click("R", [
      "letter-right 0 x1, card-turn 0 x1, points-up 0 x1, streak-step 0 x1.26, streak-full 0 x1",
    ]);
    await click("Undo", ["stop"]);
    await click("Z", ["letter-wrong 0 x1", "turn-change 0 x1"]);
    await click("Undo", ["stop", "stop"]);
    await click("Wrong word", ["turn-change 0 x1", "word-wrong 0 x1"]);
    await click("Undo", ["stop"]);
    await click("double", ["card-play 0 x1, boost 0 x1"]);
  },
};

/** The sword as Block's board opens, then the low hit as Davi's countdown opens. Bia has no defense: no low hit, and the sword goes on either way. */
export const Attack: Story = {
  args: { attack: true },
  play: async ({ canvasElement }) => {
    const click = steps(canvasElement);
    const played = ["attack-open 0.79 x1", "card-play 0 x1"];
    await click("block", played, "cardPlayed");
    // The Shield's turn is on the engine's clock, which has run a little.
    const turn = expect.stringMatching(/^card-turn 1\.[23]\d x1$/);
    await click(
      "Pick davi",
      ["stop", turn, "attack-warning 0.45 x1"],
      "defensesRevealed",
    );
    await click("Again", []);
    // Undo stops the low hit, the turn and the sword still to come.
    await click("Undo", ["stop", "stop", "stop"]);
    await click("block", played);
    await click("Pick bia", ["stop", "attack-hit 0.3 x1"], "attackHit");
    await click("Undo", ["stop", "stop"]);
    // An undo whose state still names the last pick stops the sword too.
    await click("block", played);
    await click("Pick bia", ["stop", "attack-hit 0.3 x1"]);
    await click("curse", ["stop", ...played]);
    await click("Undo", ["stop", "stop"]);
  },
};
