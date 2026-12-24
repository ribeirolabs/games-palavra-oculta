import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import type { Dispatch } from "../../../storage/useGame";

import type { GameState, PauseReason } from "../../../engine/types";
import {
  boughtBy,
  clockAtZero,
  brokeResults,
  shopping,
  up,
  useShopClock,
} from "../../../fixtures/wire-shop";
import { expectPausedLine } from "../../../fixtures/ui-single-paused";
import { t } from "../../../i18n";
import { SingleScreen, type SingleScreenProps } from "../SingleScreen";

function Show({ state, dispatch }: SingleScreenProps) {
  return <SingleScreen state={useShopClock(state)} dispatch={dispatch} />;
}

/** As `shopping`, on the single screen, with a skip to undo. */
const single = (...[nina, state]: Parameters<typeof shopping>): GameState =>
  shopping(nina, { lastAction: { type: "shopSkip" }, ...state }, "single");
const under = (reason: PauseReason) => single({}, { pauseReasons: [reason] });

/** Every action goes through the engine, with the same draw on every run. */
function Live({
  state,
  spy,
}: {
  spy?: (action: Parameters<Dispatch>[0]) => void;
  state: GameState;
}) {
  const [live, setLive] = useState(useShopClock(state));
  return (
    <SingleScreen
      state={live}
      dispatch={(action) => {
        spy?.(action);
        setLive((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }));
      }}
    />
  );
}

const meta = {
  title: "Screens/Single/Shop",
  component: Show,
  parameters: { layout: "fullscreen" },
  args: { state: single(), dispatch: fn() },
} satisfies Meta<typeof Show>;

export default meta;
type Story = StoryObj<typeof meta>;

const sent = (type: string, rest: object = {}) =>
  expect.objectContaining({ type, ...rest });

/** The buttons of the control line nothing covers. */
const lineButtons = (canvasElement: HTMLElement) =>
  [
    ...canvasElement.querySelectorAll<HTMLElement>(
      "[data-part=host-controls] button",
    ),
  ].filter((button) => !button.closest("[inert]"));

const full = [up("block"), up("x-ray"), up("double")];

/** The board's options and the line's both buy. Desfazer is last before the menu. */
export const Options: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Comprar Incomum" }),
    );
    await expect(args.dispatch).toHaveBeenNthCalledWith(
      1,
      sent("shopChoose", { option: "uncommon" }),
    );
    await expect(args.dispatch).toHaveBeenNthCalledWith(2, sent("shopBuy"));
    await userEvent.click(canvas.getByRole("button", { name: "Comum" }));
    await expect(args.dispatch).toHaveBeenNthCalledWith(
      3,
      sent("shopChoose", { option: "common" }),
    );
    await expect(args.dispatch).toHaveBeenNthCalledWith(4, sent("shopBuy"));
    await expect(canvas.getByRole("button", { name: "Rara" })).toBeDisabled();

    const line = lineButtons(canvasElement);
    await expect(line.map((b) => b.textContent)).toEqual([
      "Defesa",
      "Comum",
      "Incomum",
      "Rara",
      `${t("ui-shop.skip")}${t("ui-host-controls.keyEsc")}`,
      expect.stringMatching(/^Desfazer.*Ctrl Z$/),
      "",
    ]);
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(args.dispatch).toHaveBeenLastCalledWith(sent("undo"));
  },
};

/** The clock ran out: nothing happens by itself, and Pular still works. */
export const AtZero: Story = {
  args: { state: single({}, { countdown: clockAtZero }) },
  render: ({ state, dispatch }) => <Live state={state} spy={dispatch} />,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() =>
      expect(args.dispatch).toHaveBeenCalledWith(sent("timerExpired")),
    );
    await expect(args.dispatch).toHaveBeenCalledTimes(1);
    await expect(canvas.getAllByRole("timer")[0]).toHaveTextContent("0");
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(args.dispatch).toHaveBeenLastCalledWith(sent("shopSkip")),
    );
  },
};

/** A full hand that chose Comum: a red mark discards, Voltar goes back. */
export const Discard: Story = {
  args: {
    state: single(
      { hand: full },
      {
        phase: {
          kind: "shop",
          order: ["nina", "leo", "bia"],
          index: 0,
          option: "common",
        },
      },
    ),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText(t("ui-shop.whichLeaves"), { selector: "[data-status]" }),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: "Tirar Raio-X da mão" }),
    );
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      sent("shopBuy", { discard: 1 }),
    );
    // The board's Voltar and the line's.
    for (const button of canvas.getAllByRole("button", {
      name: t("ui-shop.back"),
    })) {
      await userEvent.click(button);
      await expect(args.dispatch).toHaveBeenLastCalledWith(
        sent("shopChoose", { option: null }),
      );
    }
  },
};

const coveredPlay: Story["play"] = async ({ args, canvasElement }) => {
  const buy = within(canvasElement).getByRole("button", {
    name: "Comprar Incomum",
  });
  await expect(buy.closest("[inert]")).not.toBeNull();
  await userEvent.keyboard("{Escape}");
  await expect(args.dispatch).not.toHaveBeenCalledWith(sent("shopSkip"));
};

/** The peek covers the shop: its stage is inert and Esc is the peek's. */
export const UnderPeek: Story = {
  args: { state: under("peek") },
  play: coveredPlay,
};

/** The same under the menu. */
export const UnderMenu: Story = {
  args: { state: under("menu") },
  play: coveredPlay,
};

/** The host's pause carried into the shop: Space resumes, and the board has no buttons. */
export const CarriedPause: Story = {
  args: { state: under("manual") },
  play: async ({ args, canvasElement }) => {
    await expectPausedLine(canvasElement);
    await expect(
      within(canvasElement).queryByRole("button", { name: /^Comprar|^Pular/ }),
    ).toBeNull();
    await waitFor(async () => {
      await userEvent.keyboard(" ");
      await expect(args.dispatch).toHaveBeenCalledWith(
        sent("setPause", { reason: "manual", paused: false }),
      );
    });
  },
};

/** Nina buys: Continuar waits for the card to land in her hand. Then Leo comes in, his choices locked while he does. */
export const LastScene: Story = {
  render: ({ state, dispatch }) => <Live state={state} spy={dispatch} />,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Comprar Incomum" }),
    );
    const line = lineButtons(canvasElement);
    await expect(line.map((b) => b.textContent)).toEqual([
      t("shop-leave-rules.continue"),
      expect.stringMatching(/^Desfazer.*compra/),
      "",
    ]);
    await expect(line[0]).toBeDisabled();
    await waitFor(() => expect(line[0]).toBeEnabled(), { timeout: 10_000 });
    await expect(line[0]).not.toHaveAttribute("aria-keyshortcuts");
    args.dispatch.mockClear();
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard(" ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.click(line[0]!);
    await expect(args.dispatch).toHaveBeenLastCalledWith(sent("shopContinue"));
    for (const name of ["Defesa", "Comum"])
      await expect(canvas.getByRole("button", { name })).toBeDisabled();
    await waitFor(
      () => expect(canvas.getByRole("button", { name: "Comum" })).toBeEnabled(),
      { timeout: 10_000 },
    );
  },
};

/** The saved game opened while it waits, under the host's pause: both Continuar work at once, and there is no resume. */
export const BoughtUnderPause: Story = {
  args: {
    state: boughtBy("uncommon", {}, { pauseReasons: ["manual"] }, "single"),
  },
  play: async ({ args, canvasElement }) => {
    const buttons = within(canvasElement).getAllByRole("button", {
      name: t("shop-leave-rules.continue"),
    });
    await expect(buttons).toHaveLength(2);
    for (const button of buttons) {
      await userEvent.click(button);
      await expect(args.dispatch).toHaveBeenLastCalledWith(
        sent("shopContinue"),
      );
    }
  },
};

/** Nina has 1 point: no ring, every option disabled, and Pular or Esc skips. */
export const BrokeTurn: Story = {
  args: { state: single({ score: 1 }) },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("timer")).toBeNull();
    await expect(canvas.queryByRole("button", { name: /^Comprar/ })).toBeNull();
    for (const name of ["Defesa", "Comum", "Incomum", "Rara"])
      await expect(canvas.getByRole("button", { name })).toBeDisabled();
    for (const button of canvas.getAllByRole("button", { name: /^Pular/ })) {
      await userEvent.click(button);
      await expect(args.dispatch).toHaveBeenLastCalledWith(sent("shopSkip"));
    }
    args.dispatch.mockClear();
    await waitFor(async () => {
      await userEvent.keyboard("{Escape}");
      await expect(args.dispatch).toHaveBeenCalledWith(sent("shopSkip"));
    });
  },
};

/** Nobody can pay: the resting notice on the board once the arrival ends, and the line holds only Continuar, with no key, beside the menu, disabled until then. */
export const Notice: Story = {
  args: { state: brokeResults("single") },
  render: ({ state, dispatch }) => <Live state={state} spy={dispatch} />,
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: new RegExp(t("screen-single.nextRound")),
      }),
    );
    const line = lineButtons(canvasElement);
    await expect(line.map((b) => b.textContent)).toEqual([
      t("shop-leave-rules.continue"),
      "",
    ]);
    await expect(line[0]).toBeDisabled();
    await waitFor(() => expect(line[0]).toBeEnabled(), { timeout: 10_000 });
    // The arrival's last 0.28 s (HANDOVER) lie over the resting copy, then it goes.
    await waitFor(() =>
      expect(
        within(canvasElement).getAllByText(t("shop-leave-rules.nobodyCanBuy")),
      ).toHaveLength(1),
    );
    await expect(line[0]).not.toHaveAttribute("aria-keyshortcuts");
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard(" ");
    await expect(args.dispatch).toHaveBeenCalledOnce();
    await userEvent.click(line[0]!);
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      sent("closeNobodyCanBuy"),
    );
  },
};
