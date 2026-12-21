import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { t } from "../../i18n";
import type { ValueIcon } from "./icons";
import { ValueIcons } from "./ValueIcons";

const double = (times = 2): ValueIcon => ({ place: "waiting", times });
const bet: ValueIcon = { place: "bet", closed: false };
const betClosed: ValueIcon = { place: "bet", closed: true };

const meta = {
  title: "Components/ValueIcons",
  component: ValueIcons,
  args: { icons: [], size: "stage" },
  render: (args) => (
    <div className="flex gap-16 texture-stone p-8">
      {[
        [double()],
        [double(4)],
        [double(8)],
        [double(16)],
        [bet],
        [betClosed],
        [double(), bet],
        [bet, double(4)],
        [double(), betClosed],
        [betClosed, double()],
      ].map((icons, i) => (
        <ValueIcons key={i} {...args} icons={icons} />
      ))}
    </div>
  ),
} satisfies Meta<typeof ValueIcons>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ×2, ×4, ×8, ×16, the bet open and closed, then both in each order. */
export const Stage: Story = {};
export const Panel: Story = { args: { size: "panel" } };

/** The area around an icon opens its card too, and stops halfway to the next one. */
export const Clickable: Story = {
  args: { icons: [double(), bet], onClick: fn() },
  render: (args) => (
    <div className="texture-stone p-8">
      <ValueIcons {...args} />
    </div>
  ),
  play: async ({ args, canvas }) => {
    const box = (name: string) =>
      canvas.getByRole("button", { name }).getBoundingClientRect();
    const first = box(t("ui-value-icons.double", { times: 2 }));
    const second = box(t("ui-value-icons.bet", { times: 3 }));
    const y = first.y + first.height / 2;
    const click = (x: number, at = y) =>
      (document.elementFromPoint(x, at) as HTMLElement).click();
    const opened = async (place: string, times: number) => {
      await expect(args.onClick).toHaveBeenCalledTimes(times);
      await expect(args.onClick).toHaveBeenLastCalledWith(place);
    };
    click(first.right + 4);
    await opened("waiting", 1);
    click(second.left - 4);
    await opened("bet", 2);
    click(first.left - 9, first.top - 9);
    await opened("waiting", 3);
    click(second.right + 9, second.bottom + 9);
    await opened("bet", 4);
    click(second.right + 12);
    await expect(args.onClick).toHaveBeenCalledTimes(4);
  },
};
