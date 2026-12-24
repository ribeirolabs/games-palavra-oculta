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
import { TypedGuess } from "../../../components/AdminTurn/TypedGuess";
import { Alphabet } from "../../../components/Alphabet/Alphabet";
import { CardArt } from "../../../components/CardArt/CardArt";
import { CountdownRing } from "../../../components/CountdownRing/CountdownRing";
import { lettersLeft } from "../../../components/HostControls/lettersLeft";
import { afterTurn } from "../../../components/CutInTab/order";
import { heldByHost } from "../../../engine/reduce";
import type { HostView, PlayerId } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { typedGuess, type HostTyping, type Moment } from "../../moment";

// From pressure-anytime and host-panel-pressure-anytime.
// tailwind-merge isn't installed, so each state sets its colours once.
const offers = tv({
  slots: {
    // The center's second row, under the turn and outside its scroll.
    place: [measure, "col-start-1 row-start-2 pt-2 pb-3.5"],
    // The names wrap beside the line's title, and go under it in a very narrow center.
    line: "flex flex-wrap items-start gap-x-3 gap-y-2 border-2 px-3 py-[7px] font-ui not-first:border-t-0 first:rounded-t-[9px] last:rounded-b-[9px]",
    head: "flex min-h-[34px] w-37 flex-none items-center gap-2.5 text-base/5 font-bold",
    art: "size-7 flex-none",
    buttons: "flex min-w-0 flex-[1_1_140px] flex-wrap gap-2",
    button:
      "min-h-[34px] max-w-full min-w-0 rounded-lg border-2 px-3 py-0.5 text-[15px] leading-[1.1] font-bold wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
  },
  variants: {
    card: { "cut-in": {}, pressure: {} },
    paused: {
      false: {
        line: "bg-linear-to-b",
        head: "text-cream-100",
        button:
          "cursor-pointer border-iron-570 bg-linear-to-b from-iron-740 to-iron-840 text-cream-100 shadow-drop-2",
      },
      true: {
        line: "border-iron-750 bg-iron-890",
        head: "text-iron-440",
        art: "text-iron-480",
        button:
          "cursor-default border-iron-780 bg-iron-910 text-iron-480 opacity-60",
      },
    },
  },
  compoundVariants: [
    {
      card: "cut-in",
      paused: false,
      className: {
        line: "border-steel-555 from-steel-765 to-steel-850",
        art: "text-reaction-icon",
      },
    },
    {
      card: "pressure",
      paused: false,
      className: {
        line: "border-rust-535 from-rust-755 to-rust-860",
        art: "text-rust-85",
      },
    },
  ],
});

const nameOf = (view: HostView, id: PlayerId | undefined) =>
  view.players.find((p) => p.id === id)?.name ?? "";

/**
 * The cards played out of turn, in the host's panel: during another player's turn,
 * a line each for Cut In and Pressure names who can play it. After a Cut In, the
 * host judges that player's guess, or types it.
 */
const CutIn: Moment = ({ view, dispatch, typing }) => {
  const { phase } = view;
  const hidden = view.cardDetails !== null || view.pendingCards.length > 0;
  const locked = view.pauseReasons.some((r) => heldByHost.includes(r));
  const guesser =
    !hidden && phase.kind === "cutInGuess" ? phase.player : undefined;

  const judgeGuess = (correct: boolean) =>
    guesser && dispatch({ type: "judgeGuess", correct, by: guesser });
  // useAdminShortcuts binds only in phase `turn`.
  useShortcuts(
    guesser && !locked && !typing?.open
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
        typing={typing}
      />
    );
  if (view.cutIn.length + view.pressure.length === 0) return null;
  return (
    <Offers
      view={view}
      // They close while the turn's guess is typed, as on the single screen.
      locked={locked || typing?.open !== undefined}
      dispatch={dispatch}
    />
  );
};

export default CutIn;

function Offers({
  view,
  locked,
  dispatch,
}: {
  view: HostView;
  locked: boolean;
  dispatch: Dispatch;
}) {
  const lines = [
    {
      card: "cut-in",
      holders: view.cutIn,
      title: "wire-cut-in.cutInLine",
      label: "wire-cut-in.cutsIn",
    },
    {
      card: "pressure",
      holders: view.pressure,
      title: "wire-cut-in.pressureLine",
      label: "wire-cut-in.playsPressure",
    },
  ] as const;

  return (
    <div className={offers().place()}>
      <div data-part="cut-in">
        {lines.map(({ card, holders, title, label }) => {
          if (holders.length === 0) return null;
          const s = offers({ card, paused: locked });
          return (
            <div key={card} className={s.line()}>
              <div className={s.head()}>
                <CardArt card={card} className={s.art()} />
                <span>{t(title)}</span>
              </div>
              <div className={s.buttons()}>
                {afterTurn(
                  view.players,
                  view.turn?.player ?? null,
                  holders,
                ).map((player) => {
                  const name = nameOf(view, player);
                  return (
                    <button
                      key={player}
                      type="button"
                      disabled={locked}
                      aria-label={t(label, { name })}
                      onClick={() =>
                        dispatch({ type: "playCard", player, card })
                      }
                      className={s.button()}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Judge({
  view,
  guesser,
  locked,
  onJudge,
  typing,
}: {
  view: HostView;
  guesser: PlayerId;
  locked: boolean;
  onJudge: (correct: boolean) => void;
  typing?: HostTyping;
}) {
  const now = useNow();
  const open = typing?.open;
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
              {open ? (
                lettersLeft(open.left)
              ) : (
                <NamedText text={t("wire-cut-in.guessedWord")} name={name} />
              )}
            </div>
            <div className="text-2xl font-bold whitespace-nowrap text-gold-260">
              {t("ui-admin-turn-controls.worth", { n: view.wordValue })}
            </div>
          </div>
          {typing && open ? (
            <>
              <TypedGuess {...typedGuess(typing, open)} />
              <div className="mt-4">
                <Alphabet
                  letters={view.letters}
                  size="admin"
                  guess
                  onLetter={open.addLetter}
                  off={open.stopped}
                />
              </div>
            </>
          ) : (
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
              <button
                type="button"
                disabled={locked}
                onClick={typing?.start}
                className={adminButton({
                  disabled: locked,
                  className: "col-span-full",
                })}
              >
                {t("ui-admin-turn-controls.type")}
              </button>
            </div>
          )}
        </div>
      </div>
    </AdminMoment>
  );
}
