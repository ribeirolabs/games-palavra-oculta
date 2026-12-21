import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { defenses } from "../../engine/deck";
import { publicView } from "../../engine/view";
import {
  davi,
  daviDefense,
  heldCards,
  longest,
  seven,
  three,
  type LastPlayer,
} from "../../fixtures/fix-last-place-card-wait";
import { still } from "../../fixtures/idle";
import { LastPlaceCards, type LastPlaceCardsProps } from "./LastPlaceCards";
import { shownCards } from "./shownCards";

/** Through `publicView`, so face-down defenses are masked by the engine. */
const cards = (...last: LastPlayer[]) =>
  shownCards(publicView(heldCards(last, "split")))!;

const meta = {
  title: "Components/LastPlaceCards",
  component: LastPlaceCards,
  parameters: { layout: "fullscreen" },
  // Its cards are measured
  beforeEach: still,
  decorators: [
    (Story, { args, parameters }) => (
      <div
        className={
          args.layout === "stage"
            ? "h-[1080px] w-[1920px] texture-stone"
            : "texture-stone p-5"
        }
        style={{ width: parameters.width as number | undefined }}
      >
        <Story />
      </div>
    ),
  ],
  args: { cards: cards(davi), layout: "stage" },
} satisfies Meta<typeof LastPlaceCards>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every card is inside the box, and only names are cut. */
const fits: Story["play"] = async ({ canvasElement }) => {
  await document.fonts.ready;
  const box = canvasElement.querySelector(".texture-stone")!;
  const { left, top, right, bottom } = box.getBoundingClientRect();
  for (const el of canvasElement.querySelectorAll('[data-part="held-card"]')) {
    const r = el.getBoundingClientRect();
    await expect(r.left).toBeGreaterThanOrEqual(left);
    await expect(r.top).toBeGreaterThanOrEqual(top);
    await expect(r.right).toBeLessThanOrEqual(right);
    await expect(r.bottom).toBeLessThanOrEqual(bottom);
    await expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth);
    // A rare card's round pips hang a little below it.
    await expect(el.scrollHeight).toBeLessThanOrEqual(el.clientHeight + 14);
  }
};

export const One: Story = { play: fits };

/** Nothing on the page says which defense it is. */
export const OneFaceDown: Story = {
  args: { cards: cards(daviDefense) },
  play: async (context) => {
    await fits(context);
    const { canvasElement } = context;
    await expect(
      within(canvasElement).getByText("Ninguém sabe qual é, nem o dono."),
    ).toBeVisible();
    for (const id of defenses)
      await expect(canvasElement.innerHTML).not.toContain(id);
  },
};

export const OneLongest: Story = {
  args: { cards: cards(longest) },
  play: fits,
};

export const Two: Story = {
  args: { cards: cards(three[0]!, three[1]!) },
  play: fits,
};

export const Three: Story = { args: { cards: cards(...three) }, play: fits };

/** The long name is cut above its card. */
export const ThreeLongest: Story = {
  args: { cards: cards(three[0]!, longest, seven[6]!) },
  play: fits,
};

export const Four: Story = {
  args: { cards: cards(...seven.slice(0, 4)) },
  play: fits,
};

export const Seven: Story = { args: { cards: cards(...seven) }, play: fits };

/** On the single screen and the admin, a click opens the card's details. */
export const OpenCard: Story = {
  args: { cards: cards(...three), onOpenCard: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Eliminar 1 letra" }),
    );
    await expect(args.onOpenCard).toHaveBeenCalledExactlyOnceWith(
      args.cards[1],
    );
  },
};

const admin = (
  width: number,
  args: Partial<LastPlaceCardsProps>,
  columns: number,
): Story => ({
  args: { layout: "admin", onOpenCard: fn(), ...args },
  parameters: { width },
  play: async (context) => {
    await fits(context);
    const list = within(context.canvasElement).getByRole("list");
    // An unused column is there, 0 px wide.
    const used = getComputedStyle(list)
      .gridTemplateColumns.split(" ")
      .filter((width) => width !== "0px");
    await expect(used).toHaveLength(columns);
  },
});

/** The center's 860 px in a 1440 window, then what is left in a 960 and a 480 one. */
export const AdminOne: Story = admin(900, {}, 1);
export const AdminTwo: Story = admin(
  900,
  { cards: cards(...three.slice(0, 2)) },
  2,
);
export const AdminSeven: Story = admin(900, { cards: cards(...seven) }, 2);
export const AdminOne690: Story = admin(690, { cards: cards(longest) }, 1);
export const AdminTwo690: Story = admin(
  690,
  { cards: cards(...three.slice(0, 2)) },
  2,
);
export const AdminSeven690: Story = admin(690, { cards: cards(...seven) }, 2);
export const AdminSevenNarrow: Story = admin(
  330,
  { cards: cards(...seven) },
  1,
);
