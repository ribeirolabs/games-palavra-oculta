import { LetterPick } from "../../../components/LetterPick/LetterPick";
import type { PublicView } from "../../../engine/types";
import { useNow } from "../../../hooks/useTicker";
import type { Moment } from "../../moment";

/** tv-banned-letter: the host picks in the admin; the TV shows the word and the alphabet as the stage draws them. */
const BannedLetter: Moment<PublicView> = ({ view }) => (
  <LetterPick view={view} now={useNow()} />
);

export default BannedLetter;
