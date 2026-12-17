import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";

import { Stage, type StageProps } from "./Stage";

/** A dashed, labeled block standing in for a slot's real content. */
function Block({
  name,
  width,
  height,
  className = "",
}: {
  name: string;
  width?: number;
  height?: number;
  className?: string;
}) {
  return (
    <div
      style={{ width, height }}
      className={`flex shrink-0 items-center justify-center border-2 border-dashed border-brass-420 text-2xl text-brass-300 ${className}`}
    >
      {name}
    </div>
  );
}

const panel = (width: number, i: number, current = false) => (
  <Block
    key={i}
    name={`player ${i + 1}`}
    width={width}
    height={current ? 214 : 188}
  />
);

const slots: StageProps = {
  players: [320, 320, 440, 320, 320].map((w, i) => panel(w, i, i === 2)),
  word: <Block name="word" width={1720} height={390} />,
  info: <Block name="info" width={1720} height={72} />,
  footer: <Block name="footer" width={1920} height={296} />,
};

const controls = <Block name="controls" height={90} className="w-full" />;

function Box({
  width,
  height,
  children,
}: {
  width: number;
  height: number;
  children: ReactNode;
}) {
  return <div style={{ width, height }}>{children}</div>;
}

const meta = {
  title: "Components/Stage",
  component: Stage,
  parameters: { layout: "fullscreen" },
  args: slots,
  render: (args) => (
    <Box width={1920} height={1080}>
      <Stage {...args} />
    </Box>
  ),
} satisfies Meta<typeof Stage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tv: Story = {};

export const Full: Story = {
  args: { controls },
  render: (args) => (
    <Box width={1440} height={900}>
      <Stage {...args} />
    </Box>
  ),
};

export const FullAt1080: Story = {
  args: { controls },
};

export const EightPlayers: Story = {
  args: {
    players: Array.from({ length: 8 }, (_, i) => panel(215, i, i === 0)),
  },
};

export const TwoPlayers: Story = {
  args: { players: [panel(440, 0, true), panel(320, 1)] },
};

export const LongPhrase: Story = {
  args: {
    word: (
      <div className="flex w-full gap-1 border-2 border-dashed border-brass-420">
        {Array.from({ length: 30 }, (_, i) => (
          <div key={i} className="h-24 flex-1 bg-iron-740" />
        ))}
      </div>
    ),
  },
};

export const Overlay: Story = {
  args: {
    overlay: (
      <div className="flex size-full items-center justify-center bg-iron-975/90 text-4xl text-brass-300">
        overlay
      </div>
    ),
  },
};

/** A screen passing `null` or `false` gets no overlay layer and no controls line. */
export const EmptySlots: Story = {
  args: { overlay: null, controls: false },
};
