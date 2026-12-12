import { ArrowRight, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/progress";
import type { Progress } from "@/features/progress/progress";
import { cfopCases, cfopStages, type CfopStage } from "./cfop";

const lessons: Record<CfopStage, { title: string; description: string }> = {
  F2L: { title: "First two layers", description: "Pair each corner with its edge, then insert the pair into its slot." },
  OLL: { title: "Orientation of the last layer", description: "Flip and twist the last-layer pieces until the top face is one color." },
  PLL: { title: "Permutation of the last layer", description: "Move the last-layer pieces into their final positions." },
};

export function Courses({ started, busy, progress, open }: {
  started: boolean; busy: boolean;
  progress: Partial<Record<CfopStage, Progress>>;
  open: (stage?: CfopStage) => void;
}) {
  return <div className="main-pane">
    <h1>Courses</h1>
    <section className="course-panel" aria-label="CFOP course">
      <header className="course-heading">
        <div>
          <div className="course-name"><BookOpen size={18} /><h2>CFOP <span>3×3</span></h2></div>
          <p>Build the cross first, then practice F2L, OLL, and PLL with interactive algorithms.</p>
        </div>
        <Button onClick={() => open()} disabled={busy}>{started ? "Open course" : "Start course"}</Button>
      </header>
      <div className="course-stages">
        {cfopStages.map((stage) => {
          const stats = progress[stage];
          return <section className="course-stage" key={stage}>
            <h3>{stage} <span>{cfopCases[stage].length} cases</span></h3>
            <strong>{lessons[stage].title}</strong>
            <p>{lessons[stage].description}</p>
            {stats && <div className="course-progress">
              <span>{stats.learned + stats.mastered} of {stats.total} complete</span>
              <ProgressBar progress={stats} />
            </div>}
            <Button variant="outline" onClick={() => open(stage)} disabled={busy || (started && !stats)}>
              Open {stage} <ArrowRight size={14} />
            </Button>
          </section>;
        })}
      </div>
    </section>
  </div>;
}
