import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { t } from "../../i18n";
import { AdminMoment, NamedText } from "./AdminMoment";
import { adminButton, keyChip } from "./variants";

const named = (name: string) => ({
  title: <NamedText text={t("ui-admin-turn-controls.turnOf")} name={name} />,
  subtitle: (
    <NamedText text={t("ui-admin-turn-controls.whatDid")} name={name} oneLine />
  ),
});

const meta = {
  title: "Components/AdminMoment",
  component: AdminMoment,
  args: {
    timer: {
      id: "1",
      kind: "turn",
      owner: null,
      durationMs: 60_000,
      endsAt: 45_000,
      remainingMs: 45_000,
    },
    now: 0,
    warnSeconds: 10,
    ...named("Nina"),
    actions: (
      <>
        <button type="button" className={adminButton()}>
          {t("ui-admin-turn-controls.pause")}
          <span className={keyChip}>
            {t("ui-admin-turn-controls.keySpace")}
          </span>
        </button>
        <button
          type="button"
          disabled
          className={adminButton({ disabled: true })}
        >
          {t("ui-admin-turn-controls.pass")}
        </button>
      </>
    ),
    // Taller than the box, so it scrolls.
    children: (
      <div data-testid="body" className="h-[500px] rounded-lg bg-iron-840" />
    ),
  },
  // The center's grid, under the word.
  decorators: [
    (Story, { parameters }) => (
      <div
        className="grid h-[400px] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] texture-stone"
        style={{ width: (parameters.boxWidth as number | undefined) ?? 900 }}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AdminMoment>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The body scrolls and the head stays. */
export const Main: Story = {
  play: async ({ canvas }) => {
    const title = canvas.getByText(/^Vez de/);
    const body = canvas.getByTestId("body");
    const top = () => title.getBoundingClientRect().top;
    const [titleTop, bodyTop] = [top(), body.getBoundingClientRect().top];
    body.parentElement!.parentElement!.scrollTop = 80;
    await expect(top()).toBe(titleTop);
    await expect(body.getBoundingClientRect().top).toBe(bodyTop - 80);
  },
};

export const Late: Story = {
  args: {
    timer: {
      id: "1",
      kind: "turn",
      owner: null,
      durationMs: 60_000,
      endsAt: 0,
      remainingMs: 0,
    },
    subtitle: t("ui-admin-turn-controls.timeUp"),
    late: true,
  },
};

/** A moment without a clock or buttons. */
export const HeadOnly: Story = {
  args: { timer: null, actions: undefined },
};

/** Only the name is cut, and the buttons go under the title. */
export const LongNameNarrow: Story = {
  args: named("Ana Carolina Vasconcelos de Albuquerque"),
  parameters: { boxWidth: 460 },
};

const row = "flex flex-wrap items-start gap-3";

/** Every button, on and off. */
export const Buttons: Story = {
  args: {
    children: (
      <div className="flex flex-col gap-3">
        {[false, true].map((disabled) => (
          <div key={String(disabled)} className={row}>
            {(["sm", "md", "lg"] as const).map((size) =>
              (["plain", "correct", "danger"] as const).map((tone) => (
                <div key={size + tone} className="w-30">
                  <button
                    type="button"
                    disabled={disabled}
                    className={adminButton({ size, tone, disabled })}
                  >
                    {t("ui-admin-turn-controls.play")}
                  </button>
                </div>
              )),
            )}
          </div>
        ))}
      </div>
    ),
  },
};
