import { Shop } from "../../../components/Shop/Shop";
import { config } from "../../../engine/config";
import type { Phase, PublicView } from "../../../engine/types";
import { useNow } from "../../../hooks/useTicker";
import type { Moment } from "../../moment";

type ShopPhase = Extract<Phase, { kind: "shop" }>;

/** The shopping round, for the room to read: the host buys in the admin. */
const ShopMoment: Moment<PublicView> = ({ view }) =>
  view.phase.kind === "shop" ? <TvShop view={view} phase={view.phase} /> : null;

export default ShopMoment;

function TvShop({ view, phase }: { view: PublicView; phase: ShopPhase }) {
  const now = useNow();
  // The "nobody can buy" notice has no buyer: nothing here yet.
  const player = view.players.find((p) => p.id === phase.order[phase.index]);
  if (phase.nobodyCanBuy || !player) return null;
  const full = player.hand.length >= config.handSize;
  return (
    <div className="absolute inset-0">
      <Shop
        player={player}
        prices={view.settings.shopPrices}
        option={full ? phase.option : null}
        timer={view.countdown}
        now={now}
      />
    </div>
  );
}
