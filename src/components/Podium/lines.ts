import { t } from "../../i18n";

/** Who won, in words, for `players` in turn order: "Nina e Bia venceram!" */
export function winnerLine(players: { name: string; score: number }[]) {
  const top = Math.max(...players.map((p) => p.score));
  const winners = players.filter((p) => p.score === top);
  // One name formats as itself.
  const names = new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(
    winners.map((p) => p.name),
  );
  return winners.length === 1
    ? t("ui-podium.winner", { name: names })
    : t("ui-podium.winners", { names });
}
