import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import type { CardId, HeldCard } from "../engine/types";
import { positionsOf } from "../engine/word";
import { makePlayer, makeRound, makeState, sampleSettings } from "../fixtures";
import { TvScreen } from "../screens/tv/TvScreen";

const up = (card: CardId, roundsLeft: number | null = null): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});
const down: HeldCard = { card: "shield", faceUp: false, roundsLeft: null };

const hands: [string, HeldCard[]][] = [
  ["Bia", [down, up("double")]],
  ["Leo", [up("card-steal")]],
  ["Nina", [up("block"), up("cut-in", 2), down]],
  ["Davi", [up("x-ray"), up("curse"), down]],
  ["Rui", [up("toll", 1), up("block")]],
  ["Lia", [up("double"), up("x-ray")]],
  ["Caio", [down]],
  ["Eva", [up("cut-in", 3), up("curse"), up("double")]],
];

/** Nina plays; Rui is out of the round. */
const game = (count: number) =>
  makeState({
    settings: { ...sampleSettings, screenMode: "split" },
    players: hands.slice(0, count).map(([name, hand], i) =>
      makePlayer(name.toLowerCase(), {
        name,
        hand,
        score: 17 - 2 * i,
        out: name === "Rui",
      }),
    ),
    round: makeRound({
      word: "aeroporto",
      called: ["A", "O"],
      revealed: [
        ...positionsOf("aeroporto", "A"),
        ...positionsOf("aeroporto", "O"),
      ],
      prizePosition: 3,
    }),
    turn: { player: "nina" },
  });

const meta = {
  title: "Experiments/Idle players",
  parameters: { layout: "fullscreen" },
  globals: { idle: "on" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const button =
  "cursor-pointer rounded-md bg-iron-800 px-2.5 py-1.5 aria-pressed:bg-gold-260 aria-pressed:text-ink";

function Try() {
  const [count, setCount] = useState(5);
  const [state, setState] = useState(() => game(5));
  return (
    <div>
      <TvScreen state={state} />
      <div className="fixed top-1/4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-lg bg-iron-940 px-4 py-2 font-ui text-base text-cream-145">
        <span className="text-brass-305">Jogadores</span>
        {[3, 5, 8].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={n === count}
            onClick={() => {
              setCount(n);
              setState(game(n));
            }}
            className={button}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The whole TV with everything chosen so far. The other players' small cards turn too; Rui is out and stays still. */
export const TryIt: Story = { render: () => <Try /> };
