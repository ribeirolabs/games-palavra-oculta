import type { Meta, StoryObj } from "@storybook/react-vite";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { expect, fn, mocked, userEvent, within } from "storybook/test";

import type { Letter } from "../engine/types";
import { hostView } from "../engine/view";
import { doubleGame } from "../fixtures/anim-double";
import { useShortcuts } from "../hooks/useShortcuts";
import { useGuessLine } from "../screens/single/guessLine";
import { listenForPresses } from "./click";
import type { playSounds } from "./player";

// Developer text, not game text.

/** Listens as `App` does: in a layout effect, above the components with the keys. */
function Listener({
  play,
  children,
}: {
  play: typeof playSounds;
  children?: ReactNode;
}) {
  useLayoutEffect(() => listenForPresses(play), [play]);
  return children;
}

const look = "rounded border border-iron-440 px-3 py-1 disabled:opacity-50";

function Buttons() {
  return (
    <div className="flex gap-2">
      <button type="button" className={look}>
        Works
      </button>
      <button type="button" className={look} disabled>
        <span>Greyed out</span>
      </button>
      <p>Not a control</p>
    </div>
  );
}

const meta = {
  title: "Sounds/click",
  component: Listener,
  args: { play: fn(() => () => {}), children: <Buttons /> },
} satisfies Meta<typeof Listener>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Does one thing and checks how many clicks it made. */
const heard =
  (play: typeof playSounds) =>
  async (times: number, act: () => unknown): Promise<void> => {
    mocked(play).mockClear();
    await act();
    await expect(mocked(play).mock.calls).toEqual(
      Array.from({ length: times }, () => [
        [{ name: "click", at: 0, speed: 1 }],
      ]),
    );
  };

export const Mouse: Story = {
  play: async ({ args, canvas }) => {
    const hear = heard(args.play);
    const works = canvas.getByRole("button", { name: "Works" });
    await hear(1, () =>
      userEvent.pointer({ keys: "[MouseLeft>]", target: works }),
    );
    await hear(0, () =>
      userEvent.pointer({ keys: "[/MouseLeft]", target: works }),
    );
    // Both presses of a double-click
    await hear(2, () => userEvent.dblClick(works));
    await hear(0, () =>
      userEvent.pointer({ keys: "[MouseRight]", target: works }),
    );
    await hear(0, () => userEvent.click(canvas.getByText("Not a control")));
    // The browser sends the pointer's events to the icon in a disabled button.
    const icon = canvas.getByText("Greyed out");
    for (const target of [icon, icon.closest("button")!])
      await hear(0, () =>
        target.dispatchEvent(
          new PointerEvent("pointerdown", {
            pointerType: "mouse",
            button: 0,
            bubbles: true,
          }),
        ),
      );
  },
};

export const Touch: Story = {
  play: async ({ args, canvas }) => {
    const hear = heard(args.play);
    const works = canvas.getByRole("button", { name: "Works" });
    const send = (...types: string[]) => {
      for (const type of types)
        works.dispatchEvent(
          new PointerEvent(type, {
            pointerType: "touch",
            button: type === "pointercancel" ? -1 : 0,
            bubbles: true,
          }),
        );
    };
    await hear(0, () => send("pointerdown"));
    await hear(1, () => send("pointerup", "click"));
    await hear(1, () => send("pointerdown", "pointerup", "click"));
    // A touch that became a scroll
    await hear(0, () => send("pointerdown", "pointercancel"));
  },
};

export const Keys: Story = {
  play: async ({ args, canvas }) => {
    const hear = heard(args.play);
    canvas.getByRole("button", { name: "Works" }).focus();
    await hear(1, () => userEvent.keyboard("{Enter}"));
    await hear(1, () => userEvent.keyboard("[Space]"));
    await hear(1, () => userEvent.keyboard("{Enter>3/}"));
    await hear(1, () => userEvent.keyboard("[Space>3/]"));
    await hear(0, () => userEvent.keyboard("a{Tab}"));
  },
};

function NameForm() {
  const [name, setName] = useState("");
  return (
    <form className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
      <input
        aria-label="Name"
        className="border px-2"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button type="submit" className={look} disabled={name === ""}>
        Add
      </button>
    </form>
  );
}

export const Form: Story = {
  args: { children: <NameForm /> },
  play: async ({ args, canvas }) => {
    const hear = heard(args.play);
    const field = canvas.getByLabelText("Name");
    // A scripted key doesn't make the browser press the submit button, so this does.
    const enter = async () => {
      await userEvent.type(field, "{Enter}", { skipClick: true });
      canvas.getByRole<HTMLButtonElement>("button", { name: "Add" }).click();
    };
    field.focus();
    await hear(0, enter);
    await hear(0, () => userEvent.keyboard("ana"));
    await hear(1, enter);
  },
};

function KeyUser() {
  useShortcuts({ A: () => {}, B: () => false });
  useShortcuts({ C: () => {}, D: () => false }, { capture: true });
  return <Buttons />;
}

export const Shortcut: Story = {
  args: { children: <KeyUser /> },
  play: async ({ args, canvas }) => {
    const hear = heard(args.play);
    const works = canvas.getByRole("button", { name: "Works" });
    for (const [clicks, silent] of ["ab", "cd"]) {
      await hear(1, () => userEvent.keyboard(clicks!));
      await hear(1, () => userEvent.keyboard(clicks!));
      await hear(0, () => userEvent.keyboard(silent!));
      await hear(1, () => userEvent.click(works));
      await hear(1, () => userEvent.keyboard(clicks!));
      await hear(1, () => userEvent.keyboard(`{${clicks}>3/}`));
    }
  },
};

/** "aeroporto" with E, R, P and R still hidden. */
function GuessDemo() {
  const [view] = useState(() =>
    hostView(doubleGame({ doubles: 0 }, "single", Date.now())),
  );
  const [guess, setGuess] = useState("");
  const line = useGuessLine({
    view,
    dispatch: () => {},
    guess,
    setGuess,
    text: "Guessing",
    onCheck: () => {},
    onCancel: () => {},
  });
  return (
    <div className="flex [zoom:0.5] flex-col gap-4">
      {line.word}
      <div className="flex gap-2">
        {(["E", "R"] as Letter[]).map((letter) => (
          <button
            key={letter}
            type="button"
            className={look}
            onClick={() => line.addLetter?.(letter)}
          >
            {letter}
          </button>
        ))}
      </div>
      {line.controls}
    </div>
  );
}

export const Guess: Story = {
  args: { children: <GuessDemo /> },
  play: async ({ args, canvas }) => {
    const hear = heard(args.play);
    const input = canvas.getByRole("textbox");
    // Off the input, a letter or Backspace takes the focus back, so each key leaves it again.
    for (const place of [() => input.focus(), () => input.blur()]) {
      const press = (times: number, key: string) =>
        hear(times, () => {
          place();
          return userEvent.keyboard(key);
        });
      await press(1, "e");
      await expect(input).toHaveValue("E");
      await hear(1, () =>
        userEvent.click(canvas.getByRole("button", { name: "R" })),
      );
      await expect(input).toHaveValue("ER");
      await press(0, "7");
      await press(0, "{Enter}");
      await press(1, "p");
      await press(1, "r");
      await press(0, "x");
      await expect(input).toHaveValue("ERPR");
      await press(1, "{Enter}");
      await press(1, "{Escape}");
      for (let i = 0; i < 4; i++) await press(0, "{Backspace}");
      await expect(input).toHaveValue("");
    }
  },
};

function UnmountDemo({ play }: { play: typeof playSounds }) {
  const [mounted, setMounted] = useState(true);
  return (
    <>
      {mounted && <Listener play={play} />}
      <KeyUser />
      <button type="button" className={look} onClick={() => setMounted(false)}>
        Unmount
      </button>
    </>
  );
}

export const Unmounted: Story = {
  render: ({ play }) => <UnmountDemo play={play} />,
  play: async ({ args, canvasElement }) => {
    const hear = heard(args.play);
    const button = (name: string) =>
      within(canvasElement).getByRole("button", { name });
    await hear(1, () => userEvent.click(button("Unmount")));
    await hear(0, () => userEvent.click(button("Works")));
    await hear(0, () => userEvent.keyboard("ac"));
  },
};
