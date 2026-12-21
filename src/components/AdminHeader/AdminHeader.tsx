import type { GameEndMode } from "../../engine/types";
import { t } from "../../i18n";
import { adminHeader } from "./variants";

export interface AdminHeaderProps {
  roundNumber: number;
  /** `Settings.gameEnd`. */
  gameEnd: GameEndMode;
  tvConnected: boolean;
  onOpenTv: () => void;
  /** Missing: Partida is greyed out, as on the words page. */
  onOpenMenu?: () => void;
}

/** Before round 1 the game's length; during it, the round. */
function meta(roundNumber: number, gameEnd: GameEndMode): string[] {
  const round = { round: roundNumber };
  if (roundNumber === 0) {
    if (gameEnd.kind === "endless") return [];
    if (gameEnd.kind === "points")
      return [t("ui-admin-header.target", { target: gameEnd.target })];
    return [
      gameEnd.rounds === 1
        ? t("ui-admin-header.oneRound")
        : t("ui-admin-header.rounds", { total: gameEnd.rounds }),
    ];
  }
  if (gameEnd.kind === "rounds")
    return [t("ui-admin-header.roundOf", { ...round, total: gameEnd.rounds })];
  return [
    t("ui-admin-header.round", round),
    ...(gameEnd.kind === "points"
      ? [t("ui-admin-header.target", { target: gameEnd.target })]
      : []),
  ];
}

export function AdminHeader({
  roundNumber,
  gameEnd,
  tvConnected,
  onOpenTv,
  onOpenMenu,
}: AdminHeaderProps) {
  const s = adminHeader({ connected: tvConnected });

  return (
    <header className={s.root()}>
      <div className={s.content()}>
        <div className={s.title()}>{t("ui-admin-header.name")}</div>
        {meta(roundNumber, gameEnd).map((text) => (
          <div key={text} className={s.meta()}>
            {text}
          </div>
        ))}
        <div className={s.actions()}>
          <div role="status" className={s.status()}>
            <span className={s.dot()} />
            {t(tvConnected ? "ui-admin-header.tvOn" : "ui-admin-header.tvOff")}
          </div>
          <button
            type="button"
            onClick={onOpenTv}
            className={s.button({ button: "primary" })}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                d="M10 4H4v16h16v-6M14 3h7v7M21 3L11 13"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.6}
              />
            </svg>
            {t("ui-admin-header.openTv")}
          </button>
          <button
            type="button"
            onClick={onOpenMenu}
            disabled={!onOpenMenu}
            className={s.button({ button: "ghost" })}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                d="M3 5h18v3H3zM3 10.5h18v3H3zM3 16h18v3H3z"
                fill="currentColor"
              />
            </svg>
            {t("ui-admin-header.menu")}
          </button>
        </div>
      </div>
    </header>
  );
}
