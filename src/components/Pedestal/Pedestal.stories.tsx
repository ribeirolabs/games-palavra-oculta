import type { Meta, StoryObj } from "@storybook/react-vite";

import { Pedestal, type PedestalProps } from "./Pedestal";

type Column = Omit<PedestalProps, "size" | "topScore"> & { width: number };

/** Pedestals bottom-aligned in fixed-width columns, as `tv-round-end` lines them up. */
function Row({
  size,
  columns,
  gap,
  width = 1920,
}: {
  size: PedestalProps["size"];
  columns: Column[];
  gap: number;
  width?: number;
}) {
  const topScore = Math.max(...columns.map((c) => c.score));
  return (
    <div className="flex items-end justify-center p-8" style={{ width, gap }}>
      {columns.map(({ width, ...column }) => (
        <div key={column.name} style={{ width }}>
          <Pedestal {...column} size={size} topScore={topScore} />
        </div>
      ))}
    </div>
  );
}

/** Stands in for the free-card mark that ui-round-end draws. */
const sampleBadge = (
  <span className="block size-11 rotate-6 rounded-md bg-gold-260 shadow-drop-3" />
);

const meta = {
  title: "Components/Pedestal",
  component: Pedestal,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="flex min-h-screen items-end justify-center p-8">
        <Story />
      </div>
    ),
  ],
  args: { name: "Bia", score: 14, topScore: 25, size: "round" },
  render: (args) => (
    <div style={{ width: 252 }}>
      <Pedestal {...args} />
    </div>
  ),
} satisfies Meta<typeof Pedestal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Plain: Story = {};

export const RoundGuesser: Story = {
  args: { name: "Nina", score: 25, medal: "gold", gain: 8 },
};

/** What a Toll took from the guesser. */
export const RoundToll: Story = {
  args: { score: 18, toll: 4 },
};

/** The body grows past its formula to fit the band and the score. */
export const RoundTollLow: Story = {
  args: { score: 1, topScore: 40, toll: 1 },
};

export const RoundTollTwoDigits: Story = {
  args: { score: 22, toll: 12 },
};

/** Letter points only. */
export const RoundLetters: Story = {
  args: { letters: 1 },
};

/** The guesser also scored letters. */
export const RoundGuesserLetters: Story = {
  args: { name: "Nina", score: 25, medal: "gold", gain: 8, letters: 3 },
};

/** A Toll player with letters, at the height two bands need. */
export const RoundTollLetters: Story = {
  args: { score: 9, topScore: 49, toll: 4, letters: 1, height: 216 },
};

/** Only Double's part of the letters, as in "Ninguém acertou, com Dobro". */
export const RoundDouble: Story = {
  args: { double: 1 },
};

/** Letters and their doubled part. */
export const RoundLettersDouble: Story = {
  args: { score: 20, letters: 3, double: 3 },
};

/** `tv-round-end-points`, the mixed turn: every band but the rust one. */
export const RoundGuesserLettersDouble: Story = {
  args: {
    name: "Nina",
    score: 37,
    topScore: 37,
    medal: "gold",
    gain: 8,
    letters: 4,
    double: 11,
  },
};

/** A Toll player whose own letters were doubled, at the height three bands need. */
export const RoundTollLettersDouble: Story = {
  args: {
    height: 274,
    name: "Leo",
    score: 22,
    topScore: 49,
    toll: 16,
    letters: 1,
    double: 1,
  },
};

/** The highest value: two Doubles and All or Nothing. */
export const RoundDoubleThreeDigits: Story = {
  args: {
    name: "Nina",
    score: 113,
    topScore: 113,
    medal: "gold",
    gain: 24,
    letters: 3,
    double: 72,
  },
};

/** The widest numbers in each band. */
export const RoundTwoDigits: Story = {
  render: () => (
    <Row
      size="round"
      gap={20}
      columns={[
        {
          name: "Nina",
          score: 113,
          medal: "gold",
          gain: 96,
          letters: 17,
          width: 252,
        },
        { name: "Bia", score: 98, toll: 48, letters: 12, width: 252 },
        { name: "Rui", score: 84, letters: 24, width: 252 },
      ]}
    />
  ),
};

/** Score 0 at the least height its content needs. */
export const RoundScoreZero: Story = {
  args: { name: "Davi", score: 0, height: 82 },
};

export const RoundEnd: Story = {
  render: () => (
    <Row
      size="round"
      gap={20}
      columns={[
        { name: "Nina", score: 25, medal: "gold", gain: 8, width: 252 },
        { name: "Bia", score: 14, width: 252 },
        { name: "Rui", score: 12, width: 252 },
        { name: "Leo", score: 9, width: 252 },
        { name: "Davi", score: 6, badge: sampleBadge, width: 252 },
      ]}
    />
  ),
};

export const Podium: Story = {
  render: () => (
    <Row
      size="podium"
      gap={14}
      columns={[
        { name: "Leo", score: 27, place: 4, width: 270 },
        { name: "Bia", score: 41, medal: "silver", place: 2, width: 340 },
        { name: "Nina", score: 52, medal: "gold", place: 1, width: 380 },
        { name: "Rui", score: 33, medal: "bronze", place: 3, width: 340 },
        { name: "Davi", score: 19, place: 5, width: 270 },
      ]}
    />
  ),
};

export const PodiumTie: Story = {
  render: () => (
    <Row
      size="podium"
      gap={14}
      columns={[
        { name: "Rui", score: 33, medal: "bronze", place: 3, width: 340 },
        { name: "Nina", score: 52, medal: "gold", place: 1, width: 380 },
        { name: "Bia", score: 52, medal: "gold", place: 1, width: 380 },
        { name: "Leo", score: 27, place: 4, width: 270 },
      ]}
    />
  ),
};

export const Places: Story = {
  render: () => (
    <Row
      size="podium"
      gap={14}
      columns={[
        { name: "Nina", score: 52, medal: "gold", place: 1, width: 340 },
        { name: "Bia", score: 52, medal: "silver", place: 2, width: 340 },
        { name: "Rui", score: 52, medal: "bronze", place: 3, width: 340 },
        { name: "Leo", score: 52, place: 4, width: 340 },
      ]}
    />
  ),
};

export const ZeroScores: Story = {
  render: () => (
    <div className="flex flex-col gap-8">
      <Row
        size="round"
        gap={20}
        columns={["Nina", "Bia", "Rui", "Leo"].map((name) => ({
          name,
          score: 0,
          width: 252,
        }))}
      />
      <Row
        size="podium"
        gap={14}
        columns={[
          { name: "Bia", score: 0, medal: "silver", place: 1, width: 340 },
          { name: "Nina", score: 0, medal: "gold", place: 1, width: 380 },
          { name: "Rui", score: 0, medal: "bronze", place: 1, width: 340 },
          { name: "Leo", score: 0, place: 1, width: 270 },
        ]}
      />
    </div>
  ),
};

export const EightPlayers: Story = {
  render: () => (
    <Row
      size="round"
      gap={0}
      width={1720}
      columns={[
        { name: "Nina", score: 25, medal: "gold", gain: 8, width: 215 },
        { name: "Bia", score: 14, width: 215 },
        { name: "Maria Eduarda Albuquerque", score: 13, width: 215 },
        { name: "Rui", score: 12, width: 215 },
        { name: "Leo", score: 9, badge: sampleBadge, width: 215 },
        { name: "Davi", score: 6, width: 215 },
        { name: "Teca", score: 3, width: 215 },
        { name: "Gui", score: 0, width: 215 },
      ]}
    />
  ),
};

export const LongName: Story = {
  render: () => (
    <div className="flex items-end gap-14">
      <div style={{ width: 252 }}>
        <Pedestal
          name="Maria Eduarda Albuquerque"
          score={14}
          topScore={25}
          size="round"
          badge={sampleBadge}
        />
      </div>
      <div style={{ width: 380 }}>
        <Pedestal
          name="Maria Eduarda Albuquerque"
          score={52}
          topScore={52}
          size="podium"
          medal="gold"
          place={1}
        />
      </div>
    </div>
  ),
};
