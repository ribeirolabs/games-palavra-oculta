import { useState } from "react";

import { PeekWord } from "../../../components/PeekWord/PeekWord";
import { playClick } from "../../../sounds/click";
import type { Moment, MomentProps } from "../../moment";

/** "Ver a palavra": holding only shows the word, so `peek` and the stopped timer last until Fechar or Esc. */
function Peek({ view, dispatch }: MomentProps) {
  // Starts hidden on every mount, so a reload with `peek` saved opens on the warning.
  const [showing, setShowing] = useState(false);
  return (
    <PeekWord
      word={view.word}
      tiles={view.tiles}
      prizePosition={view.prizePosition}
      showing={showing}
      onHoldChange={setShowing}
      onClose={() => {
        playClick();
        dispatch({ type: "setPause", reason: "peek", paused: false });
      }}
    />
  );
}

const PeekMoment: Moment = (props) =>
  props.view.pauseReasons.includes("peek") ? <Peek {...props} /> : null;

export default PeekMoment;
