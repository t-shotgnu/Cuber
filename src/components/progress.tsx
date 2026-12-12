import { completed, type Progress } from "@/features/progress/progress";

export function ProgressBar({ progress, compact = false }: { progress: Progress; compact?: boolean }) {
  const percent = completed(progress);
  return <progress className={compact ? "compact-progress" : undefined} value={percent} max={100}
    aria-label={`Learning progress: ${percent}% complete`} />;
}

export function ProgressSummary({ progress }: { progress: Progress }) {
  return <section className="progress-summary" aria-label="Learning progress">
    <div className="progress-numbers">
      <span><strong>{progress.total}</strong> Total</span>
      <span><strong>{progress.learned}</strong> Learned</span>
      <span><strong>{progress.mastered}</strong> Mastered</span>
      <span className="completion"><strong>{completed(progress)}%</strong> Complete</span>
    </div>
    <ProgressBar progress={progress} />
  </section>;
}
