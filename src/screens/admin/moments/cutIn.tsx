import { tv } from "tailwind-variants";

import {
  AdminMoment,
  NamedText,
} from "../../../components/AdminMoment/AdminMoment";
import { LeadCard } from "../../../components/AdminMoment/LeadCard";
import {
  adminButton,
  measure,
  pick,
} from "../../../components/AdminMoment/variants";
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

// Colours from host-panel-cut-in-*, sizes from host-panel-responsive.
// tailwind-merge isn't installed, so each state sets its colours once.
const banner = tv({
  slots: {
    // The center's second row, under the turn.
    place: [measure, "col-start-1 row-start-2 pt-2 pb-3.5"],
    // The names go beside the title while they fit, then under it.
    root: "flex flex-wrap items-center gap-x-3.5 gap-y-2.5 rounded-lg border-2 px-3 py-2 font-ui",
    head: "flex min-w-0 flex-[1_1_220px] items-center gap-2.5",
    art: "size-8 flex-none",
    title: "text-base/5 font-bold wrap-anywhere",
    subtitle: "text-sm/[18px] wrap-anywhere",
    buttons: "flex max-w-full min-w-0 flex-wrap gap-2",
    button:
      "min-h-9 max-w-full min-w-0 rounded-lg border-2 px-3 py-1 text-[15px] leading-[1.1] font-bold wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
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
  },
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
  const s = banner({ paused: locked });

  return (
    <div className={s.place()}>
      <div data-part="cut-in" className={s.root()}>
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
                {one ? t("wire-cut-in.guessed", { name }) : name}
              </button>
            );
          })}
        </div>
      </div>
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
  const name = nameOf(view, guesser);
  const turnPlayer = nameOf(view, view.turn?.player);

  return (
    <AdminMoment
      timer={null}
      now={now}
      title={<NamedText text={t("wire-cut-in.cutsIn")} name={name} />}
      subtitle={
        <NamedText text={t("wire-cut-in.missHint")} name={turnPlayer} oneLine />
      }
      actions={
        <div className="flex min-w-0 items-center gap-2.5">
          {view.turnTimer && (
            <CountdownRing
              timer={view.turnTimer}
              now={now}
              size="xs"
              quiet
              className="[--ring:37px]"
            />
          )}
          <div className="min-w-0 text-sm/[18px]">
            <div className="text-brass-305">
              <NamedText
                text={t("wire-cut-in.turnPaused")}
                name={turnPlayer}
                oneLine
              />
            </div>
            <div className="text-iron-440">
              {t("wire-cut-in.backAfterGuess")}
            </div>
          </div>
        </div>
      }
    >
      <div className={pick}>
        <LeadCard card={{ card: "cut-in", faceDown: false, roundsLeft: null }}>
          {t("ui-target-picker.cardOf", { name })}
        </LeadCard>
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="min-w-0 font-title text-[22px]/[26px] font-medium text-cream-130">
              <NamedText text={t("wire-cut-in.guessedWord")} name={name} />
            </div>
            <div className="text-2xl font-bold whitespace-nowrap text-gold-260">
              {t("ui-admin-turn-controls.worth", { n: view.wordValue })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {(
              [
                [
                  "correct",
                  "correct",
                  "M4 13l5 5L20 6",
                  "Shift+Enter",
                  "keyCorrect",
                ],
                [
                  "wrong",
                  "danger",
                  "M5 5l14 14M19 5L5 19",
                  "Shift+Backspace",
                  "keyWrong",
                ],
              ] as const
            ).map(([label, tone, d, shortcut, hint]) => (
              <div key={label}>
                <button
                  type="button"
                  disabled={locked}
                  aria-keyshortcuts={shortcut}
                  onClick={() => onJudge(label === "correct")}
                  className={adminButton({
                    size: "lg",
                    tone,
                    disabled: locked,
                  })}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path
                      d={d}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={4}
                    />
                  </svg>
                  <span>{t(`ui-admin-turn-controls.${label}`)}</span>
                </button>
                <div
                  aria-hidden="true"
                  className="mt-2 text-center text-sm/[18px] text-iron-320"
                >
                  {t(`ui-admin-turn-controls.${hint}`)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminMoment>
  );
}
