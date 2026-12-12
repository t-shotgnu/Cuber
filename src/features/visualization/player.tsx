import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { Alg } from "cubing/alg";
import { SimpleAlgIndexer, TwistyPlayer, type ExperimentalMillisecondTimestamp } from "cubing/twisty";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select";
import { validateNotation, type PuzzleType } from "./notation";
import { rotationToBottom, type CrossColor } from "./cross-color";
import { errorMessage } from "@/types";

type Start = "inverse" | "solved" | "setup";

export default function Player({ notation, type, setup, crossColor }: {
  notation: string; type: PuzzleType; setup: string; crossColor: CrossColor;
}) {
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<{ player: TwistyPlayer; indexer: SimpleAlgIndexer } | null>(null);
  const time = useRef(0);
  const [start, setStart] = useState<Start>("inverse");
  const [speed, setSpeed] = useState(1);
  const [move, setMove] = useState(0);
  const [moves, setMoves] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let removed = false;
    let player: TwistyPlayer | undefined;
    time.current = 0;
    setMoves([]);
    setMove(0);
    setPlaying(false);
    setError("");

    async function mount() {
      const parsed = await validateNotation(notation, type);
      if (!parsed) return;
      const custom = start === "setup" && setup.trim() ? await validateNotation(setup, type) : null;
      if (removed || !host.current) return;
      const rotation = type === "3x3x3" ? rotationToBottom(crossColor, "yellow") : "";
      const initialState = [rotation, start === "inverse" ? parsed.alg.invert().toString() : "",
        start === "setup" ? custom?.alg.toString() ?? "" : ""].filter(Boolean).join(" ");
      player = new TwistyPlayer({
        puzzle: type, alg: parsed.alg, visualization: "auto", viewerLink: "none",
        background: "none", controlPanel: "none", experimentalDragInput: "auto",
        experimentalMovePressInput: "none", experimentalSetupAlg: initialState ? Alg.fromString(initialState) : new Alg(),
        experimentalSetupAnchor: "start",
      });
      player.indexer = "simple";
      player.timestamp = "start";
      const indexer = new SimpleAlgIndexer(parsed.kpuzzle, parsed.alg);
      host.current.append(player);
      controller.current = { player, indexer };
      setMoves(parsed.moves.map((entry) => entry.toString()));
    }

    void mount().catch((cause: unknown) => { if (!removed) setError(errorMessage(cause)); });
    return () => {
      removed = true;
      player?.remove();
      controller.current = null;
    };
  }, [notation, type, setup, start, crossColor]);

  // Drive the documented player timestamp using cubing.js's own move durations.
  useEffect(() => {
    const current = controller.current;
    if (!playing || !current) return;
    const { player, indexer } = current;
    const duration = indexer.algDuration();
    const started = performance.now();
    const offset = time.current;
    let frame = 0;
    function tick(now: number) {
      time.current = Math.min(duration, offset + (now - started) * speed);
      const timestamp = time.current as ExperimentalMillisecondTimestamp;
      player.timestamp = timestamp;
      if (time.current >= duration) {
        setMove(moves.length);
        setPlaying(false);
        return;
      }
      setMove(indexer.timestampToIndex(timestamp));
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, moves.length]);

  function seek(index: number) {
    const current = controller.current;
    if (!current) return;
    const target = Math.max(0, Math.min(moves.length, index));
    if (target === moves.length) {
      time.current = current.indexer.algDuration();
      current.player.timestamp = "end";
    } else {
      const timestamp = current.indexer.indexToMoveStartTimestamp(target);
      time.current = timestamp;
      current.player.timestamp = timestamp;
    }
    setMove(target);
    setPlaying(false);
  }

  return <section className="player" aria-label="Algorithm playback">
    <div className="player-canvas">
      <div className="twisty-host" ref={host} />
      {error && <p className="player-message error" role="alert">{error}</p>}
      {!error && moves.length === 0 && <p className="player-message muted" role="status">Loading puzzle…</p>}
    </div>
    <div className="player-settings">
      <label>Start state<SelectField<Start> label="Start state" value={start} onChange={setStart} options={[
        { value: "inverse", label: "Algorithm inverse" },
        { value: "solved", label: "Solved puzzle" },
        { value: "setup", label: "Custom setup", disabled: !setup.trim() },
      ]} /></label>
      <label>Speed<SelectField label="Speed" value={String(speed)} onChange={(value) => setSpeed(Number(value))}
        options={[0.25, 0.5, 0.75, 1, 1.5, 2, 3].map((rate) => ({ value: String(rate), label: `${rate}×` }))} /></label>
    </div>
    <div className="playback">
      <Button size="icon" variant="ghost" aria-label="Restart" title="Restart" disabled={!moves.length}
        onClick={() => seek(0)}><RotateCcw size={16} /></Button>
      <Button size="icon" variant="ghost" aria-label="Previous move" title="Previous move" disabled={move === 0}
        onClick={() => seek(move - 1)}><SkipBack size={16} /></Button>
      <Button size="icon" aria-label={playing ? "Pause" : "Play"} disabled={!moves.length} onClick={() => {
        if (move === moves.length) seek(0);
        setPlaying(!playing);
      }}>{playing ? <Pause size={17} /> : <Play size={17} />}</Button>
      <Button size="icon" variant="ghost" aria-label="Next move" title="Next move"
        disabled={move >= moves.length} onClick={() => seek(move + 1)}><SkipForward size={16} /></Button>
      <span className="move-count" title="Current move and total moves">{moves.length ? Math.min(move + 1, moves.length) : 0} / {moves.length}</span>
    </div>
    <div className="move-strip" aria-label="Jump to move">
      {moves.map((token, index) => <button type="button" className={index === move ? "current-move" : ""}
        aria-current={index === move ? "step" : undefined} title={`Move ${index + 1}`}
        key={index} onClick={() => seek(index)}>{token}</button>)}
      {moves.length === 0 && <code>{notation}</code>}
    </div>
  </section>;
}
