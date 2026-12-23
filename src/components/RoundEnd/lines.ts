import type { PlayerId, RoundEnd } from "../../engine/types";
import { t } from "../../i18n";

/** How the round ended, in words. `detail` and `last` are null when there is nothing to say. */
export function roundEndLines(
  end: RoundEnd,
  players: { id: PlayerId; name: string }[],
  lastPlace: PlayerId[],
) {
  // `by` may have left the game; the lines then read without a name.
  const byName =
    end.kind === "nobody"
      ? undefined
      : players.find((p) => p.id === end.by)?.name;

  const title =
    end.kind === "guessed"
      ? byName === undefined
        ? t("ui-round-end.guessedNoName")
        : t("ui-round-end.guessed", { name: byName })
      : t(`ui-round-end.${end.kind}`);
  const detail =
    end.kind === "nobody"
      ? t(
          end.skipped
            ? "skip-word-engine.skippedDetail"
            : "ui-round-end.nobodyDetail",
        )
      : end.kind === "completed"
        ? byName === undefined
          ? t("ui-round-end.completedDetailNoName")
          : t("ui-round-end.completedDetail", { name: byName })
        : null;

  const lastNames = players
    .filter((p) => lastPlace.includes(p.id))
    .map((p) => p.name);
  // One name formats as itself.
  const names = new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(
    lastNames,
  );
  const last =
    lastNames.length === 0
      ? null
      : lastNames.length === 1
        ? t("ui-round-end.lastPlace", { name: names })
        : t("ui-round-end.lastPlaceTie", { names });

  return { title, detail, last };
}
