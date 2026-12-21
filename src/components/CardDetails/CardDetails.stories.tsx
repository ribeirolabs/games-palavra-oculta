import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { mask } from "../../engine/word";
import type { CardId, PublicCard } from "../../engine/types";
import { Stage } from "../Stage/Stage";
import { WordBoard } from "../WordBoard/WordBoard";
import {
  CardDetails,
  CardDetailsClose,
  type CardDetailsProps,
} from "./CardDetails";

const up = (card: CardId, roundsLeft: number | null = null): PublicCard => ({
  faceDown: false,
  card,
  roundsLeft,
});

/** A placeholder block, so the backdrop is seen over real content. */
function Block({ width, height }: { width: number; height: number }) {
  return (
    <div
      style={{ width, height }}
      className="shrink-0 border-2 border-dashed border-brass-420 bg-iron-740"
    />
  );
}

/** The details over a sample stage, at the TV's 1920×1080. */
function OnStage(props: CardDetailsProps) {
  return (
    <div style={{ width: 1920, height: 1080 }}>
      <Stage
        players={[320, 320, 440, 320, 320].map((w, i) => (
          <Block key={i} width={w} height={i === 2 ? 214 : 188} />
        ))}
        word={
          <WordBoard
            look="stage"
            tiles={mask("aeroporto", [0, 3, 5, 7, 8])}
            prizePosition={7}
          />
        }
        info={<Block width={1720} height={72} />}
        footer={<Block width={1920} height={296} />}
        overlay={<CardDetails {...props} />}
      />
    </div>
  );
}

const meta = {
  title: "Components/CardDetails",
  component: CardDetails,
  parameters: { layout: "fullscreen" },
  render: (args) => <OnStage {...args} />,
} satisfies Meta<typeof CardDetails>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Attack: Story = {
  args: { card: up("block"), owner: "Nina" },
};

export const RareWithRoundsLeft: Story = {
  args: { card: up("cut-in", 2), owner: "Davi" },
};

export const LastRound: Story = {
  args: { card: up("all-or-nothing", 1), owner: "Davi" },
};

export const LongestText: Story = {
  args: { card: up("x-ray"), owner: "Nina" },
};

export const LineBreak: Story = {
  args: { card: up("second-chance"), owner: "Bia" },
};

export const FaceDownDefense: Story = {
  args: { card: { faceDown: true }, owner: "Davi" },
};

export const LongOwnerName: Story = {
  args: { card: up("cut-in", 3), owner: "Maria Eduarda Albuquerque" },
};

/** The single screen: the X at the stage's top right. The TV passes no `onClose`. */
export const StageWithClose: Story = {
  args: { card: up("cut-in", 2), owner: "Davi", onClose: fn() },
  play: async ({ args, canvasElement }) => {
    const close = within(canvasElement).getByRole("button", { name: "Fechar" });
    const box = close.getBoundingClientRect();
    const stage = canvasElement.querySelector("[role=dialog]")!;
    const edge = stage.getBoundingClientRect();
    await expect(box.top - edge.top).toBeLessThanOrEqual(80);
    await expect(edge.right - box.right).toBeLessThanOrEqual(80);
    await userEvent.click(close);
    await expect(args.onClose).toHaveBeenCalledOnce();
  },
};

/** Both looks of the close button: the stage X and the admin's gold "Fechar na TV". */
export const CloseButtons: Story = {
  args: { card: up("block"), owner: "Nina" },
  render: () => (
    <div className="flex items-center gap-10 texture-stone p-10">
      <div className="relative size-42">
        <CardDetailsClose layout="stage" onClose={fn()} />
      </div>
      <CardDetailsClose layout="admin" onClose={fn()} />
    </div>
  ),
};

/** The admin's center, under the moment's head. */
const inAdmin: Story["render"] = (args, { parameters }) => (
  <div
    className="@container texture-stone p-5"
    style={{ width: (parameters.boxWidth as number | undefined) ?? 900 }}
  >
    <CardDetails {...args} />
  </div>
);

export const AdminAttack: Story = {
  args: { card: up("block"), owner: "Nina", layout: "admin" },
  render: inAdmin,
};

export const AdminRare: Story = {
  args: {
    card: up("cut-in", 2),
    owner: "Davi",
    layout: "admin",
  },
  render: inAdmin,
};

export const AdminLongestText: Story = {
  args: { card: up("x-ray"), owner: "Nina", layout: "admin" },
  render: inAdmin,
};

export const AdminFaceDown: Story = {
  args: {
    card: { faceDown: true },
    owner: "Davi",
    layout: "admin",
  },
  render: inAdmin,
};

export const AdminLongestText640: Story = {
  ...AdminLongestText,
  parameters: { boxWidth: 640 },
};

/** The text goes under the card. */
export const AdminFaceDown460: Story = {
  ...AdminFaceDown,
  parameters: { boxWidth: 460 },
};
