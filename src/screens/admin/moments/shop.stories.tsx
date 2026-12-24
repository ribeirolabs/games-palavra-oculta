import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import type { Dispatch } from "../../../storage/useGame";

import {
  boughtBy,
  clockAtZero,
  brokeResults,
  down,
  shopping,
  up,
  useShopClock,
} from "../../../fixtures/wire-shop";
import { t } from "../../../i18n";
import { AdminScreen, type AdminScreenProps } from "../AdminScreen";
import { viewport } from "../pageCheck";

function Show({ state, dispatch }: AdminScreenProps) {
  return <AdminScreen state={useShopClock(state)} dispatch={dispatch} />;
}

/** Every action goes through the engine, with the same draw on every run. */
function Live({
  state,
  spy,
}: {
  spy?: (action: Parameters<Dispatch>[0]) => void;
  state: AdminScreenProps["state"];
}) {
  const [live, setLive] = useState(useShopClock(state));
  return (
    <AdminScreen
      state={live}
      dispatch={(action) => {
        spy?.(action);
        setLive((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }));
      }}
    />
  );
}

const meta = {
  title: "Screens/Admin/Shop",
  component: Show,
  parameters: { layout: "fullscreen", viewport },
  args: { state: shopping(), dispatch: fn() },
} satisfies Meta<typeof Show>;

export default meta;
type Story = StoryObj<typeof meta>;

const sent = (type: string, rest: object = {}) =>
  expect.objectContaining({ type, ...rest });

const regionIn = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("region", {
    name: t("ui-admin-choice.shopTitle", { n: 3 }),
  });
const shopIn = (canvasElement: HTMLElement) => within(regionIn(canvasElement));

const full = [up("block"), up("x-ray"), up("double")];

/** With room in the hand, Incomum buys at once. No keys and no chips. */
export const Options: Story = {
  play: async ({ args, canvasElement }) => {
    const shop = shopIn(canvasElement);
    await expect(
      regionIn(canvasElement).querySelectorAll("[aria-keyshortcuts]"),
    ).toHaveLength(0);
    await expect(shop.queryByText(t("ui-host-controls.keyEsc"))).toBeNull();
    await userEvent.keyboard("1");
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(shop.getByRole("button", { name: /^Rara/ })).toBeDisabled();
    await userEvent.click(shop.getByRole("button", { name: /^Incomum/ }));
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
    await expect(args.dispatch).toHaveBeenNthCalledWith(
      1,
      sent("shopChoose", { option: "uncommon" }),
    );
    await expect(args.dispatch).toHaveBeenNthCalledWith(2, sent("shopBuy"));
  },
};

/** The clock ran out: nothing happens by itself, and Pular still works. */
export const AtZero: Story = {
  args: { state: shopping({}, { countdown: clockAtZero }) },
  render: ({ state, dispatch }) => <Live state={state} spy={dispatch} />,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() =>
      expect(args.dispatch).toHaveBeenCalledWith(sent("timerExpired")),
    );
    await expect(args.dispatch).toHaveBeenCalledTimes(1);
    await expect(canvas.getAllByRole("timer")[0]).toHaveTextContent("0");
    await userEvent.click(canvas.getByRole("button", { name: /^Pular/ }));
    await waitFor(() =>
      expect(args.dispatch).toHaveBeenLastCalledWith(sent("shopSkip")),
    );
  },
};

/** A full hand that chose Comum: a card leaves, or Voltar goes back to the options. */
export const Discard: Story = {
  args: {
    state: shopping(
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
    const shop = shopIn(canvasElement);
    await userEvent.click(shop.getByRole("button", { name: /^Sai Raio-X/ }));
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      sent("shopBuy", { discard: 1 }),
    );
    await userEvent.click(
      shop.getByRole("button", { name: t("ui-shop.back") }),
    );
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      sent("shopChoose", { option: null }),
    );
  },
};

/** The host's pause carried into the shop: only Continuar works. */
export const CarriedPause: Story = {
  args: { state: shopping({}, { pauseReasons: ["manual"] }) },
  play: async ({ args, canvasElement }) => {
    const shop = shopIn(canvasElement);
    for (const name of [/^Defesa/, /^Comum/, /^Incomum/, /^Pular/])
      await expect(shop.getByRole("button", { name })).toBeDisabled();
    await userEvent.click(
      shop.getByRole("button", { name: t("ui-host-controls.resume") }),
    );
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith(
      sent("setPause", { reason: "manual", paused: false }),
    );
  },
};

/** Nina buys: only Continuar, once the TV's scene ends. Then Leo, his choices locked while he comes in. */
export const LastScene: Story = {
  render: ({ state, dispatch }) => <Live state={state} spy={dispatch} />,
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      shopIn(canvasElement).getByRole("button", { name: /^Incomum/ }),
    );
    await expect(regionIn(canvasElement)).toHaveTextContent(
      "Nina comprou uma Incomum",
    );
    const buttons = shopIn(canvasElement).getAllByRole("button");
    await expect(buttons.map((b) => b.textContent)).toEqual([
      t("ui-host-controls.resume"),
    ]);
    await expect(buttons[0]).toBeDisabled();
    await waitFor(() => expect(buttons[0]).toBeEnabled(), { timeout: 10_000 });
    await userEvent.click(buttons[0]!);
    await expect(args.dispatch).toHaveBeenLastCalledWith(sent("shopContinue"));
    await expect(regionIn(canvasElement)).toHaveTextContent(
      "Leo quer comprar?",
    );
    for (const name of [/^Defesa/, /^Comum/, /^Pular/])
      await expect(
        shopIn(canvasElement).getByRole("button", { name }),
      ).toBeDisabled();
    await waitFor(
      () =>
        expect(
          shopIn(canvasElement).getByRole("button", { name: /^Comum/ }),
        ).toBeEnabled(),
      { timeout: 10_000 },
    );
  },
};

/** A bought defense waits: the admin doesn't say which. */
export const BoughtDefense: Story = {
  args: {
    state: boughtBy("defense", { hand: [up("block"), down("shield")] }),
  },
  play: async ({ canvasElement }) => {
    await expect(regionIn(canvasElement)).toHaveTextContent(
      "Nina comprou uma Defesa",
    );
    await expect(document.body.innerHTML).not.toMatch(/shield|escudo/i);
  },
};

/** Nina has 1 point: no ring, every option disabled, only Pular. */
export const BrokeTurn: Story = {
  args: { state: shopping({ score: 1 }) },
  play: async ({ args, canvasElement }) => {
    const shop = shopIn(canvasElement);
    await expect(shop.queryByRole("timer")).toBeNull();
    for (const name of [/^Defesa/, /^Comum/, /^Incomum/, /^Rara/])
      await expect(shop.getByRole("button", { name })).toBeDisabled();
    await userEvent.click(shop.getByRole("button", { name: /^Pular/ }));
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith(
      sent("shopSkip"),
    );
  },
};

/** Nobody can pay: Continuar waits for the TV's notice to arrive, then starts the round. */
export const Notice: Story = {
  args: { state: brokeResults() },
  render: ({ state, dispatch }) => <Live state={state} spy={dispatch} />,
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: t("screen-single.nextRound"),
      }),
    );
    const buttons = shopIn(canvasElement).getAllByRole("button");
    await expect(buttons.map((b) => b.textContent)).toEqual([
      t("ui-host-controls.resume"),
    ]);
    await expect(buttons[0]).toBeDisabled();
    await waitFor(() => expect(buttons[0]).toBeEnabled(), { timeout: 10_000 });
    await userEvent.click(buttons[0]!);
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      sent("closeNobodyCanBuy"),
    );
  },
};
