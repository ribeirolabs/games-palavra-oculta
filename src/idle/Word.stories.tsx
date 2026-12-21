import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import { Stage } from "../components/Stage/Stage";
import { StageFooter } from "../components/StageFooter/StageFooter";
import { StageInfo, StagePlayers } from "../components/StageView/StageView";
import { WordBoard } from "../components/WordBoard/WordBoard";
import type { CardId, HeldCard, Letter } from "../engine/types";
import { publicView } from "../engine/view";
import { positionsOf } from "../engine/word";
import { makePlayer, makeRound, makeState } from "../fixtures";

/** Each word, and the letters open at the start. */
const words = [
  ["queijo", "eo"],
  ["aeroporto", "ao"],
  ["paralelepipedo", "ale"],
  ["quem não tem cão caça com gato", "aoc"],
] as const;

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});

const viewOf = (word: string, letters: string) => {
  const called = [...letters.toUpperCase()] as Letter[];
  return publicView(
    makeState({
      players: [
        makePlayer("bia", { name: "Bia", score: 14, hand: [up("double")] }),
        makePlayer("nina", {
          name: "Nina",
          score: 17,
          streak: 1,
          hand: [up("block"), up("x-ray")],
        }),
        makePlayer("davi", { name: "Davi", score: 6, hand: [up("curse")] }),
      ],
      round: makeRound({
        word,
        called,
        revealed: called.flatMap((letter) => positionsOf(word, letter)),
        prizePosition: 3,
      }),
      turn: { player: "nina" },
    }),
  );
};

const meta = {
  title: "Experiments/Idle word",
  parameters: { layout: "fullscreen" },
  globals: { idle: "on" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1.5">
      <span className="text-brass-305">{label}</span>
      {(Object.keys(options) as T[]).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
          className="cursor-pointer rounded-md bg-iron-800 px-2.5 py-1.5 aria-pressed:bg-gold-260 aria-pressed:text-ink"
        >
          {options[key]}
        </button>
      ))}
    </div>
  );
}

function Try() {
  const [index, setIndex] = useState("1");
  const [word, start] = words[Number(index)]!;
  const [letters, setLetters] = useState<string>(start);
  const view = viewOf(word, letters);

  return (
    <main className="h-dvh w-full">
      <Stage
        players={<StagePlayers view={view} now={0} />}
        word={
          <WordBoard
            look="stage"
            tiles={view.tiles}
            prizePosition={view.prizePosition}
          />
        }
        info={<StageInfo view={view} />}
        footer={
          <StageFooter
            letters={view.letters}
            hand={view.players[1]!.hand}
            onLetter={(letter) => setLetters(letters + letter)}
          />
        }
        controls={
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-iron-940 px-4 py-2.5 font-ui text-base text-cream-145">
            <Choice
              label="Palavra"
              options={{ 0: "Curta", 1: "Média", 2: "Longa", 3: "Frase" }}
              value={index as "0" | "1" | "2" | "3"}
              onChange={(next) => {
                setIndex(next);
                setLetters(words[Number(next)]![1]);
              }}
            />
            <button
              type="button"
              onClick={() => setLetters("")}
              className="cursor-pointer rounded-md bg-iron-800 px-2.5 py-1.5"
            >
              Fechar todas
            </button>
          </div>
        }
      />
    </main>
  );
}

/** The real stage: only the closed tiles turn. Click letters at the bottom to open them. */
export const TryIt: Story = { render: () => <Try /> };
