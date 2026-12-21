import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";

import { expectFit } from "../../hooks/fitCheck";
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

/** Only its overlay and controls, over whatever is behind. */
export const Clear: Story = {
  args: {
    ...Overlay.args,
    clear: true,
    players: null,
    word: null,
    info: null,
    footer: null,
    controls,
  },
  render: (args) => (
    <Box width={1440} height={900}>
      <div className="relative size-full">
        <div className="absolute inset-0">
          <Stage {...slots} controls={controls} />
        </div>
        <div className="absolute inset-0">
          <Stage {...args} />
        </div>
      </div>
    </Box>
  ),
};

/** A screen passing `null` or `false` gets no overlay layer and no controls line. */
export const EmptySlots: Story = {
  args: { overlay: null, controls: false },
};

/** The stage in a window of another shape: it grows up to 2.4:1, and as tall as it gets. */
const fit = (
  width: number,
  height: number,
  bands: "none" | "x",
  args: Partial<StageProps> = {},
): Story => ({
  args,
  render: (args) => (
    <Box width={width} height={height}>
      <Stage {...args} />
    </Box>
  ),
  play: ({ canvasElement }) => expectFit(canvasElement, bands),
});

export const Fit1024x768: Story = fit(1024, 768, "none");
export const Fit1280x800: Story = fit(1280, 800, "none");
export const Fit1366x768: Story = fit(1366, 768, "none");
export const Fit1440x1080: Story = fit(1440, 1080, "none");
export const Fit1920x1200: Story = fit(1920, 1200, "none");
/** Full mode: the control line takes its height from the window. */
export const Fit1440x900Full: Story = fit(1440, 900, "none", { controls });
export const Fit2560x1080: Story = fit(2560, 1080, "none");
export const Fit2560x1080EightPlayers: Story = fit(2560, 1080, "none", {
  players: EightPlayers.args!.players,
});
export const Fit2560x1080LongPhrase: Story = fit(2560, 1080, "none", {
  word: LongPhrase.args!.word,
});
export const Fit2560x1080Overlay: Story = fit(2560, 1080, "none", {
  overlay: Overlay.args!.overlay,
});
/** Past 2.4:1: stone bands left and right. */
export const Fit1920x600: Story = fit(1920, 600, "x");
/** Taller than 4:3: the players stay at the top, the footer at the bottom. */
export const Fit1280x1024: Story = fit(1280, 1024, "none");
/** A square window: the stage grows 1920 tall. */
export const Fit1000x1000: Story = fit(1000, 1000, "none");
