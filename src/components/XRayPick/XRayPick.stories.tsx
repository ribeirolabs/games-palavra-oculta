import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect, fn, within } from "storybook/test";

import type { Letter, LetterState, PublicTimer } from "../../engine/types";
import { mask, positionsOf } from "../../engine/word";
import { t } from "../../i18n";
import { Alphabet } from "../Alphabet/Alphabet";
import { Stage as StageFrame } from "../Stage/Stage";
import { WordBoard } from "../WordBoard/WordBoard";
import {
  AdminPick,
  type AdminPickProps,
  StagePick,
  type StagePickProps,
  XRayRules,
} from "./XRayPick";

const now = 0;
const LONG_NAME = "Maria Eduarda Albuquerque";

/** The 60 s turn with `left` seconds to go, read at `now = 0`. */
function turn(left: number, paused = false): PublicTimer {
  return {
    id: "turn",
    kind: "turn",
    owner: null,
    durationMs: 60_000,
    endsAt: paused ? null : left * 1000,
    remainingMs: left * 1000,
  };
}

const called = (word: string, letters: Letter[]) =>
  mask(
    word,
    letters.flatMap((letter) => positionsOf(word, letter)),
  );

/** A dashed, labeled block standing in for the stage's real content. */
function Block({ name, className }: { name: string; className: string }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center border-2 border-dashed border-brass-420 text-2xl text-brass-300 ${className}`}
    >
      {name}
    </div>
  );
}

const meta = {
  title: "Components/XRayPick",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

type StageArgs = Omit<StagePickProps, "word"> & {
  tiles: (string | null)[];
  prizePosition: number | null;
  /** The word above the veil can be picked. */
  onPick?: (position: number) => void;
  dimmed?: boolean;
  /** Rendered after `StagePick` in the overlay. */
  after?: ReactNode;
};
type StageStory = StoryObj<StageArgs>;

const onStage: StageStory = {
  args: {
    card: "x-ray",
    question: t("ui-x-ray-pick.question"),
    playerName: "Nina",
    turnTimer: turn(38),
    now,
    tiles: called("aeroporto", ["A", "O", "T"]),
    prizePosition: 7,
  },
  render: (
    { tiles, prizePosition, onPick, dimmed, after, ...args },
    { parameters },
  ) => (
    <div style={{ width: 1920, height: parameters.height as number }}>
      <StageFrame
        players={[320, 320, 440, 320, 320].map((width, i) => (
          <div key={i} style={{ width }}>
            <Block name={`player ${i + 1}`} className="h-[188px]" />
          </div>
        ))}
        word={
          <WordBoard look="stage" tiles={tiles} prizePosition={prizePosition} />
        }
        info={<Block name="info" className="size-full" />}
        footer={<Block name="footer" className="size-full" />}
        overlay={
          <>
            <StagePick
              {...args}
              word={
                <WordBoard
                  look="stage"
                  tiles={tiles}
                  prizePosition={prizePosition}
                  onPick={onPick}
                  dimmed={dimmed}
                />
              }
            />
            {after}
          </>
        }
      />
    </div>
  ),
  parameters: { height: 1080 },
};

/** The stage's own word, and the copy above the veil. */
const words = (canvasElement: HTMLElement) => {
  const [own, copy] = within(canvasElement).getAllByRole("group", {
    name: t("ui-word.board"),
  });
  return { own: own!, copy: copy! };
};

const sameBox = async (canvasElement: HTMLElement) => {
  const { own, copy } = words(canvasElement);
  await expect(copy.getBoundingClientRect().toJSON()).toEqual(
    own.getBoundingClientRect().toJSON(),
  );
};

/** `tv-x-ray-position`. The TV passes no `onPick`, so the word shows no pick look. */
export const Stage: StageStory = {
  ...onStage,
  play: async ({ canvasElement }) => {
    await sameBox(canvasElement);
    const { copy } = words(canvasElement);
    await expect(copy.querySelector("button")).toBeNull();
    await expect(copy.querySelector('[class*="from-gold-260"]')).toBeNull();
  },
};

/** `single-screen-x-ray-position-wrapped`. */
export const StageWrapped: StageStory = {
  ...onStage,
  args: {
    ...onStage.args,
    tiles: called("mais vale um pássaro na mão", ["A", "I", "O"]),
    prizePosition: 8,
    onPick: fn(),
  },
  play: ({ canvasElement }) => sameBox(canvasElement),
};

/** `single-screen-x-ray-position-paused`. */
export const StagePaused: StageStory = {
  ...onStage,
  args: {
    ...onStage.args,
    turnTimer: turn(38, true),
    onPick: fn(),
    dimmed: true,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("segundos · parado")).toBeInTheDocument();
  },
};

/** The pick outlives the turn's time: at zero it can still be made. */
export const StageTimeUp: StageStory = {
  ...onStage,
  args: { ...onStage.args, turnTimer: turn(0), onPick: fn() },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("segundos").parentElement).toHaveTextContent(
      /^0\s*segundos$/,
    );
    const { copy } = words(canvasElement);
    await expect(within(copy).getAllByRole("button")).toHaveLength(4);
  },
};

export const StageNoTimer: StageStory = {
  ...onStage,
  args: { ...onStage.args, turnTimer: null },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/segundos/)).toBeNull();
  },
};

/** The name gives way, and the block keeps the stage's side margins. */
export const StageLongName: StageStory = {
  ...onStage,
  // LONG_NAME alone still fits beside "usa Raio-X".
  args: { ...onStage.args, playerName: `${LONG_NAME} de Vasconcelos` },
  play: async ({ args, canvas, canvasElement }) => {
    await document.fonts.ready;
    const name = canvas.getByText(args.playerName);
    await expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    const stage = canvasElement.querySelector('[style*="zoom"]')!;
    const { right, width } = stage.getBoundingClientRect();
    const margin = (100 / 1920) * width - 1;
    // The card turns while idle, so its box moves: read its layout offset,
    // in stage pixels, which no transform touches.
    const card = canvasElement.querySelector<HTMLElement>(
      '[data-part="pick-card"]',
    )!;
    await expect(card.offsetLeft).toBeGreaterThan(99);
    const uses = canvas.getByText("usa Raio-X").getBoundingClientRect();
    await expect(right - uses.right).toBeGreaterThan(margin);
  },
};

/** A taller stage moves its word down, and the copy with it. */
export const StageTall: StageStory = {
  ...onStage,
  parameters: { height: 1200 },
  play: ({ canvasElement }) => sameBox(canvasElement),
};

/** The top of `tv-banned-letter`. What follows in the overlay paints above the veil. */
export const StageBannedLetter: StageStory = {
  ...onStage,
  args: {
    ...onStage.args,
    card: "banned-letter",
    question: "Qual letra?",
    after: (
      <Block
        name="alphabet"
        className="absolute bottom-9 left-[100px] h-[224px] w-[990px]"
      />
    ),
  },
  play: async ({ canvas }) => {
    const block = canvas.getByText("alphabet");
    block.scrollIntoView();
    const { x, y, width, height } = block.getBoundingClientRect();
    await expect(document.elementFromPoint(x + width / 2, y + height / 2)).toBe(
      block,
    );
  },
};

type AdminStory = StoryObj<AdminPickProps>;

/** The admin binds no keys here, so it shows none. */
const noKeys = async (canvasElement: HTMLElement) => {
  await expect(canvasElement.querySelector("[aria-keyshortcuts]")).toBeNull();
  await expect(within(canvasElement).queryByText(/Esc/)).toBeNull();
};

const inAdmin: AdminStory = {
  args: {
    card: "x-ray",
    title: t("ui-x-ray-pick.title", { card: t("i18n-cards.x-ray.name") }),
    hint: t("ui-x-ray-pick.hint"),
    playerName: "Nina",
    turnTimer: turn(38),
    now,
    paused: false,
    onCancel: fn(),
    onResume: fn(),
    children: <XRayRules />,
  },
  render: (args, { parameters }) => (
    <div
      className="@container texture-stone"
      style={{ width: (parameters.boxWidth as number | undefined) ?? 900 }}
    >
      <AdminPick {...args} />
    </div>
  ),
  play: ({ canvasElement }) => noKeys(canvasElement),
};

const cancel = { name: "Cancelar" };
const resume = { name: "Continuar" };

/** The center of `host-panel-x-ray-position`. */
export const Admin: AdminStory = {
  ...inAdmin,
  play: async ({ canvas, canvasElement }) => {
    await noKeys(canvasElement);
    await expect(canvas.getByRole("button", cancel)).toBeEnabled();
    await expect(canvas.queryByRole("button", resume)).toBeNull();
  },
};

/** The host's pause. */
export const AdminPaused: AdminStory = {
  ...inAdmin,
  args: { ...inAdmin.args, turnTimer: turn(38, true), paused: true },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await noKeys(canvasElement);
    await expect(canvas.getByRole("button", cancel)).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", resume));
    await expect(args.onResume).toHaveBeenCalledOnce();
  },
};

/** Stopped by the menu, not by the host's pause: nothing for Continuar to clear. */
export const AdminHeld: AdminStory = {
  ...inAdmin,
  args: { ...inAdmin.args, turnTimer: turn(38, true) },
  play: async ({ canvas, canvasElement }) => {
    await noKeys(canvasElement);
    await expect(canvas.queryByRole("button", resume)).toBeNull();
  },
};

/** At zero the pick goes on, and can still be cancelled. */
export const AdminTimeUp: AdminStory = {
  ...inAdmin,
  args: { ...inAdmin.args, turnTimer: turn(0) },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await noKeys(canvasElement);
    await userEvent.click(canvas.getByRole("button", cancel));
    await expect(args.onCancel).toHaveBeenCalledOnce();
  },
};

export const AdminNoCancel: AdminStory = {
  ...inAdmin,
  args: { ...inAdmin.args, onCancel: undefined },
  play: async ({ canvas, canvasElement }) => {
    await noKeys(canvasElement);
    await expect(canvas.getByRole("button", cancel)).toBeDisabled();
  },
};

/** A long name wraps inside the card's 134 px column. */
export const AdminLongName: AdminStory = {
  ...inAdmin,
  args: { ...inAdmin.args, playerName: LONG_NAME },
  play: async ({ canvas, canvasElement }) => {
    await noKeys(canvasElement);
    const owner = canvas.getByText(`Carta de ${LONG_NAME}`);
    await expect(owner.offsetWidth).toBe(134);
    await expect(owner.scrollWidth).toBeLessThanOrEqual(owner.clientWidth);
  },
};

const letters = {
  ...Object.fromEntries(
    [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((l) => [l, "unused"]),
  ),
  A: "correct",
  O: "correct",
  T: "correct",
  M: "wrong",
  N: "wrong",
  S: "wrong",
  U: "banned",
} as Record<Letter, LetterState>;

/** The head and card of `host-panel-banned-letter`. */
export const AdminBannedLetter: AdminStory = {
  ...inAdmin,
  args: {
    ...inAdmin.args,
    card: "banned-letter",
    title: "Letra proibida: qual letra?",
    hint: "Clique numa letra livre",
    children: (
      <>
        <Alphabet letters={letters} size="admin" onLetter={fn()} />
        <div className="pt-3 text-base/5 text-brass-305">
          Ninguém pede a letra por uma volta
        </div>
      </>
    ),
  },
};

export const AdminNarrow640: AdminStory = {
  ...AdminBannedLetter,
  parameters: { boxWidth: 640 },
};

/** The buttons go under the title. */
export const AdminNarrow460: AdminStory = {
  ...inAdmin,
  args: {
    ...inAdmin.args,
    playerName: LONG_NAME,
    paused: true,
    turnTimer: turn(38, true),
  },
  parameters: { boxWidth: 460 },
};
