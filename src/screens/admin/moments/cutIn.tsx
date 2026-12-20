import { tv } from "tailwind-variants";

import { Card } from "../../../components/Card/Card";
import { CardArt } from "../../../components/CardArt/CardArt";
import { CountdownRing } from "../../../components/CountdownRing/CountdownRing";
import { afterTurn } from "../../../components/CutInTab/order";
import { heldByHost } from "../../../engine/reduce";
import type { HostView, PlayerId } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import type { Moment } from "../../moment";
import { AdminCenter } from "../AdminScreen";

// Values from host-panel and host-panel-cut-in-*. tailwind-merge isn't installed,
// so each state sets its colours once.
const banner = tv({
  slots: {
    // Its bottom edge is at y 882 in every design, under the turn center's left edge
    // (AdminCenter). More names wrap and it grows upward. The 11 px padding gives the
    // designs' 72 and 130 px heights.
    root: "absolute bottom-[18px] left-[calc(50%-312px)] z-10 flex w-[578px] flex-col justify-center rounded-[10px] border-2 px-3.5 py-[11px] font-ui",
    head: "flex min-w-0 items-center gap-3.5",
    art: "size-11 flex-none",
    title: "truncate text-xl/[25px] font-bold",
    subtitle: "truncate text-[17px]/[21px]",
    buttons: "flex min-w-0 flex-wrap items-center",
    button:
      "flex h-11.5 max-w-full min-w-0 items-center justify-center rounded-[10px] border-2 px-3.5 text-lg leading-[1.1] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
  },
  variants: {
    paused: {
      false: {
        root: "border-steel-555 bg-linear-to-b from-steel-765 to-steel-850",
        art: "text-reaction-icon",
        title: "text-cream-100",
        subtitle: "text-brass-305",
        button:
          "cursor-pointer border-iron-570 bg-linear-to-b from-iron-740 to-iron-840 text-cream-100 shadow-drop-3",
      },
      true: {
        root: "border-iron-750 bg-iron-890",
        art: "text-iron-480",
        title: "text-iron-440",
        subtitle: "text-iron-440",
        button:
          "cursor-default border-dashed border-iron-800 bg-iron-910 text-iron-440 opacity-45",
      },
    },
    // Three or more names go on their own rows (host-panel-cut-in-many-holders):
    // equal widths, at least 112 px, so a fourth name wraps.
    many: {
      // Beside the title, the names take at most 40 % and wrap or truncate there.
      false: {
        root: "min-h-18",
        buttons: "ml-auto max-w-[40%] shrink-0 justify-end gap-2",
      },
      true: { root: "min-h-32.5", buttons: "gap-2.5 *:min-w-28 *:flex-1" },
    },
  },
});

const judge = tv({
  slots: {
    root: "flex flex-col pt-4.5 font-ui",
    // Top-aligned in its 96 px, as in host-panel-cut-in-judging.
    head: "flex items-center gap-5",
    title: "font-title text-[42px]/[50px] font-medium text-cream-130",
    subtitle: "mt-0.5 text-xl/[25px] text-brass-305",
    aside: "ml-auto flex items-center gap-3",
    body: "mt-19 flex items-start justify-between",
    lead: "flex w-46.5 flex-col items-center gap-3.5",
    caption: "text-xl/[25px] whitespace-nowrap text-brass-305",
    column: "flex w-[688px] flex-col gap-4.5",
    button:
      "flex h-33 w-83 items-center justify-center gap-2.5 rounded-[10px] border-2 px-3.5 text-[40px] leading-[1.1] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
    hint: "w-83 text-center text-lg/[22px] whitespace-nowrap text-iron-320",
  },
  variants: {
    tone: { correct: {}, wrong: {} },
    disabled: {
      true: {
        button: "cursor-default border-iron-800 bg-iron-910 text-iron-440",
      },
      false: { button: "cursor-pointer text-white shadow-drop-3" },
    },
  },
  // The colours of adminTurn's guess buttons.
  compoundVariants: [
    {
      tone: "correct",
      disabled: false,
      class: {
        button:
          "border-correct-265 bg-linear-to-b from-correct-595 to-correct-700",
      },
    },
    {
      tone: "wrong",
      disabled: false,
      class: {
        button: "border-wrong-375 bg-linear-to-b from-wrong-585 to-wrong-690",
      },
    },
  ],
});

const nameOf = (view: HostView, id: PlayerId | undefined) =>
  view.players.find((p) => p.id === id)?.name ?? "";

/**
 * Cut In in the host's panel: from the turn's start until its first letter or
 * card, a banner names who can play it; then the host judges that player's guess.
 */
const CutIn: Moment = ({ view, dispatch }) => {
  const { phase } = view;
  const hidden = view.cardDetails !== null || view.pendingCards.length > 0;
  const locked = view.pauseReasons.some((r) => heldByHost.includes(r));
  const guesser =
    !hidden && phase.kind === "cutInGuess" ? phase.player : undefined;

  const judgeGuess = (correct: boolean) =>
    guesser && dispatch({ type: "judgeGuess", correct, by: guesser });
  // useAdminShortcuts binds only in phase `turn`.
  useShortcuts(
    guesser && !locked
      ? {
          "Shift+Enter": () => judgeGuess(true),
          "Shift+Backspace": () => judgeGuess(false),
        }
      : {},
    { capture: true },
  );

  if (hidden) return null;
  if (guesser)
    return (
      <Judge
        view={view}
        guesser={guesser}
        locked={locked}
        onJudge={judgeGuess}
      />
    );
  if (phase.kind === "turn" && view.cutIn.length > 0)
    return <Offer view={view} locked={locked} dispatch={dispatch} />;
  return null;
};

export default CutIn;

function Offer({
  view,
  locked,
  dispatch,
}: {
  view: HostView;
  locked: boolean;
  dispatch: Dispatch;
}) {
  const turnPlayer = view.turn?.player ?? null;
  const holders = afterTurn(view.players, turnPlayer, view.cutIn);
  // At the wrong-letter limit no first letter will come (as turn.tsx checks).
  const { maxWrongLetters } = view.settings;
  const atLimit =
    maxWrongLetters !== null &&
    (view.players.find((p) => p.id === turnPlayer)?.wrongLetters ?? 0) >=
      maxWrongLetters;
  const one = holders.length === 1;
  const s = banner({ paused: locked, many: holders.length > 2 });

  const head = (
    <div className={s.head()}>
      <CardArt card="cut-in" className={s.art()} />
      <div className="flex min-w-0 flex-col">
        <div className={s.title()}>
          {one
            ? t("wire-cut-in.canCutIn", { name: nameOf(view, holders[0]) })
            : t("wire-cut-in.whoCutIn")}
        </div>
        <div className={s.subtitle()}>
          {locked
            ? t("wire-cut-in.backWhenResumed")
            : t(
                atLimit
                  ? "wire-cut-in.untilGuessOrPass"
                  : "wire-cut-in.untilFirstLetter",
                { name: nameOf(view, turnPlayer ?? undefined) },
              )}
        </div>
      </div>
    </div>
  );
  const buttons = (
    <div className={s.buttons()}>
      {holders.map((id) => {
        const name = nameOf(view, id);
        return (
          <button
            key={id}
            type="button"
            disabled={locked}
            onClick={() =>
              dispatch({ type: "playCard", player: id, card: "cut-in" })
            }
            className={s.button()}
          >
            <span className="truncate">
              {one ? t("wire-cut-in.guessed", { name }) : name}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={s.root()}>
      {holders.length > 2 ? (
        <div className="flex flex-col gap-3">
          {head}
          {buttons}
        </div>
      ) : (
        <div className="flex items-center gap-3.5">
          {head}
          {buttons}
        </div>
      )}
    </div>
  );
}

function Judge({
  view,
  guesser,
  locked,
  onJudge,
}: {
  view: HostView;
  guesser: PlayerId;
  locked: boolean;
  onJudge: (correct: boolean) => void;
}) {
  const now = useNow();
  const s = judge();
  const name = nameOf(view, guesser);
  const turnPlayer = nameOf(view, view.turn?.player);

  return (
    <AdminCenter>
      <div className={s.root()}>
        <div className="h-24">
          <div className={s.head()}>
            <div className="flex min-w-0 flex-col">
              <div className={s.title()}>
                {t("wire-cut-in.cutsIn", { name })}
              </div>
              <div className={s.subtitle()}>
                {t("wire-cut-in.missHint", { name: turnPlayer })}
              </div>
            </div>
            <div className={s.aside()}>
              {view.turnTimer && (
                // The design draws the stopped turn ring at 52 px.
                <CountdownRing
                  timer={view.turnTimer}
                  now={now}
                  size="xs"
                  className="[zoom:0.53]"
                />
              )}
              <div className="flex flex-col whitespace-nowrap">
                <div className="text-lg/[22px] text-brass-305">
                  {t("wire-cut-in.turnPaused", { name: turnPlayer })}
                </div>
                <div className="text-base/5 text-iron-440">
                  {t("wire-cut-in.backAfterGuess")}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={s.body()}>
          <div className={s.lead()}>
            <Card
              card={{ card: "cut-in", faceDown: false, roundsLeft: null }}
            />
            <div className={s.caption()}>
              {t("ui-target-picker.cardOf", { name })}
            </div>
          </div>
          <div className={s.column()}>
            <div className="flex h-11 items-center justify-between gap-4">
              <div className="font-title text-[30px]/9 font-medium whitespace-nowrap text-cream-130">
                {t("wire-cut-in.guessedWord", { name })}
              </div>
              <div className="text-[34px]/[42px] font-bold whitespace-nowrap text-gold-260">
                {t("ui-admin-turn-controls.worth", { n: view.wordValue })}
              </div>
            </div>
            <div className="flex gap-6">
              {(
                [
                  ["correct", "M4 13l5 5L20 6", "Shift+Enter"],
                  ["wrong", "M5 5l14 14M19 5L5 19", "Shift+Backspace"],
                ] as const
              ).map(([tone, d, shortcut]) => (
                <button
                  key={tone}
                  type="button"
                  disabled={locked}
                  aria-keyshortcuts={shortcut}
                  onClick={() => onJudge(tone === "correct")}
                  className={s.button({ tone, disabled: locked })}
                >
                  <svg
                    aria-hidden="true"
                    width="44"
                    height="44"
                    viewBox="0 0 24 24"
                    className="block shrink-0"
                  >
                    <path
                      d={d}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={4}
                    />
                  </svg>
                  <span>{t(`ui-admin-turn-controls.${tone}`)}</span>
                </button>
              ))}
            </div>
            <div aria-hidden="true" className="flex gap-6">
              <div className={s.hint()}>
                {t("ui-admin-turn-controls.keyCorrect")}
              </div>
              <div className={s.hint()}>
                {t("ui-admin-turn-controls.keyWrong")}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminCenter>
  );
}
