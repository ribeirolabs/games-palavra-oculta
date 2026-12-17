import type { GameEndMode } from "../../engine/types";
import { t } from "../../i18n";
import { adminHeader } from "./variants";

export interface AdminHeaderProps {
  roundNumber: number;
  /** `Settings.gameEnd`. */
  gameEnd: GameEndMode;
  tvConnected: boolean;
  onOpenTv: () => void;
  onOpenMenu: () => void;
}

export function AdminHeader({
  roundNumber,
  gameEnd,
  tvConnected,
  onOpenTv,
  onOpenMenu,
}: AdminHeaderProps) {
  const s = adminHeader({ connected: tvConnected });
  const round = { round: roundNumber };

  return (
    <header className={s.root()}>
      <div className="flex items-center gap-[22px]">
        <div className={s.title()}>{t("ui-admin-header.name")}</div>
        {gameEnd.kind === "rounds" ? (
          <div className={s.meta()}>
            {t("ui-admin-header.roundOf", { ...round, total: gameEnd.rounds })}
          </div>
        ) : (
          <div className={s.meta()}>{t("ui-admin-header.round", round)}</div>
        )}
        {gameEnd.kind === "points" && (
          <div className={s.meta()}>
            {t("ui-admin-header.target", { target: gameEnd.target })}
          </div>
        )}
      </div>
      <div className="flex items-center gap-3.5">
        <div role="status" className={s.status()}>
          <span className={s.dot()} />
          {t(tvConnected ? "ui-admin-header.tvOn" : "ui-admin-header.tvOff")}
        </div>
        <button
          type="button"
          onClick={onOpenTv}
          className={s.button({ button: "primary" })}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 flex-none"
          >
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
          className={s.button({ button: "ghost" })}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 flex-none"
          >
            <path
              d="M3 5h18v3H3zM3 10.5h18v3H3zM3 16h18v3H3z"
              fill="currentColor"
            />
          </svg>
          {t("ui-admin-header.menu")}
        </button>
      </div>
    </header>
  );
}
