import type { PlayerId } from "../../engine/types";
import { t } from "../../i18n";
import { Pedestal, type PedestalProps } from "../Pedestal/Pedestal";
import { podium } from "./variants";

export interface PodiumPlayer {
  id: PlayerId;
  name: string;
  score: number;
}

export interface PodiumProps {
  /** In turn order (`view.players`). */
  players: PodiumPlayer[];
}

type Medal = NonNullable<PedestalProps["medal"]>;

const medals: Medal[] = ["gold", "silver", "bronze"];
const widths = { gold: 380, silver: 340, bronze: 340, none: 270 } as const;
const GAP = 14;
const MAX_WIDTH = 1840;

// ponytail: the same scattered diamonds as RoundEnd, copied because the two
// tasks run in parallel; share them in a later cleanup.
const diamonds: [d: string, fill: string, opacity: number][] = [
  ["M373 330L379 342 373 354 368 342z", "fill-gold-145", 0.18],
  ["M1536 447L1540 453 1536 459 1532 453z", "fill-gold-145", 0.28],
  ["M141 139L144 146 141 153 138 146z", "fill-gold-145", 0.28],
  ["M39 70L47 82 39 94 30 82z", "fill-brass-300", 0.4],
  ["M1882 531L1890 543 1882 555 1874 543z", "fill-brass-300", 0.18],
  ["M31 152L35 158 31 164 27 158z", "fill-gold-510", 0.4],
  ["M399 434L405 442 399 450 394 442z", "fill-gold-260", 0.28],
  ["M58 274L61 280 58 286 55 280z", "fill-gold-260", 0.4],
  ["M218 58L227 67 218 76 209 67z", "fill-gold-260", 0.4],
  ["M247 280L252 287 247 294 242 287z", "fill-gold-260", 0.4],
  ["M427 178L434 188 427 198 420 188z", "fill-brass-300", 0.28],
  ["M167 75L171 85 167 95 162 85z", "fill-gold-260", 0.4],
  ["M1814 315L1821 325 1814 335 1807 325z", "fill-gold-260", 0.18],
  ["M1551 175L1558 182 1551 189 1544 182z", "fill-gold-260", 0.4],
  ["M1779 141L1788 150 1779 159 1770 150z", "fill-gold-510", 0.18],
  ["M1848 98L1857 107 1848 116 1839 107z", "fill-gold-145", 0.4],
  ["M1854 419L1866 431 1854 443 1842 431z", "fill-gold-145", 0.18],
  ["M1723 452L1729 458 1723 464 1717 458z", "fill-gold-260", 0.4],
  ["M1650 278L1656 284 1650 290 1644 284z", "fill-gold-510", 0.18],
  ["M1589 71L1596 81 1589 91 1582 81z", "fill-gold-260", 0.4],
  ["M240 494L248 506 240 518 232 506z", "fill-gold-510", 0.18],
  ["M407 125L412 133 407 141 401 133z", "fill-gold-510", 0.18],
  ["M1749 98L1752 105 1749 112 1746 105z", "fill-gold-510", 0.28],
  ["M190 155L197 165 190 175 183 165z", "fill-gold-145", 0.4],
  ["M1599 364L1607 372 1599 380 1591 372z", "fill-gold-510", 0.18],
  ["M153 350L159 359 153 368 146 359z", "fill-gold-510", 0.18],
  ["M1664 32L1676 44 1664 56 1652 44z", "fill-gold-510", 0.4],
  ["M327 143L339 155 327 167 315 155z", "fill-gold-145", 0.18],
  ["M279 164L288 176 279 188 271 176z", "fill-gold-260", 0.28],
  ["M209 370L212 378 209 386 205 378z", "fill-brass-300", 0.4],
];

type Placed = PodiumPlayer & { place: number; medal?: Medal; width: number };

const span = (row: Placed[]) =>
  row.reduce((sum, p) => sum + p.width, 0) + GAP * Math.max(row.length - 1, 0);

/** The end-of-game podium, a 1920×1080 canvas for `Stage`'s overlay. */
export function Podium({ players }: PodiumProps) {
  // A tie shares the place and skips the next ones: 52, 52, 33 → 1, 1, 3.
  const placed: Placed[] = players.map((p) => {
    const place = 1 + players.filter((q) => q.score > p.score).length;
    const medal = medals[place - 1];
    return { ...p, place, medal, width: widths[medal ?? "none"] };
  });
  const winners = placed.filter((p) => p.place === 1);
  const others = placed
    .filter((p) => p.place > 1)
    .sort((a, b) => a.place - b.place);

  // Winners in the middle; the others alternate left and right by place.
  const left: Placed[] = [];
  const right: Placed[] = [];
  // After a tie for first the next one goes right, as in the design.
  const tie = winners.length > 1;
  others.forEach((p, i) =>
    (i % 2 === 0) === tie ? right.push(p) : left.unshift(p),
  );
  const row = [...left, ...winners, ...right];

  const natural = span(row);
  const zoom = Math.min(1, MAX_WIDTH / natural);
  const winnersCenter =
    span(left) + (left.length ? GAP : 0) + span(winners) / 2;
  const raysOffset = (winnersCenter - natural / 2) * zoom;

  const topScore = Math.max(...players.map((p) => p.score));
  // One name formats as itself.
  const names = new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(
    winners.map((p) => p.name),
  );
  const title =
    winners.length === 1
      ? t("ui-podium.winner", { name: names })
      : t("ui-podium.winners", { names });

  const s = podium({ many: winners.length > 3 });

  return (
    <div className={s.root()}>
      <div
        aria-hidden="true"
        className={s.light()}
        style={{ left: `calc(50% + ${raysOffset}px)` }}
      >
        <div className={s.glow()} />
        <div className={s.rays()} />
      </div>
      <svg
        aria-hidden="true"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMin meet"
        className="absolute inset-0 size-full"
      >
        {diamonds.map(([d, fill, opacity]) => (
          <path key={d} d={d} className={fill} opacity={opacity} />
        ))}
      </svg>
      <div className={s.header()}>
        <div className={s.kicker()}>{t("ui-podium.gameOver")}</div>
        <div className={s.title()}>{title}</div>
      </div>
      <div className={s.row()}>
        <div className={s.pedestals()} style={{ zoom }}>
          {row.map(({ id, name, score, place, medal, width }) => (
            <div key={id} style={{ width }}>
              <Pedestal
                name={name}
                score={score}
                topScore={topScore}
                size="podium"
                medal={medal}
                place={place}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
