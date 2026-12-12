import { Alg } from "cubing/alg";
import { puzzles } from "cubing/puzzles";
import { expect, it } from "vitest";
import { calculateProgress } from "@/features/progress/progress";
import { validateNotation } from "@/features/visualization/notation";
import { cfopCases, cfopMethodId, cfopStages, courseStageGroup, createCfopCourse } from "./cfop";

it("creates all stages with independent case progress and 23 alternatives", () => {
  const course = createCfopCourse();
  const progress = calculateProgress(course);
  expect(course.cases).toHaveLength(119);
  expect(course.cases.flatMap((item) => item.variants)).toHaveLength(142);
  expect(new Set(course.cases.map((item) => item.name)).size).toBe(119);
  expect(cfopStages.map((stage) => progress.get(courseStageGroup(course.groups, stage)!.id)?.total))
    .toEqual([41, 57, 21]);
  course.cases[0].status = "learned";
  expect(calculateProgress(course).get(cfopMethodId)).toEqual({ total: 119, learned: 1, mastered: 0 });
});

it("validates the notation and every alternate against its preferred case", async () => {
  const kpuzzle = await puzzles["3x3x3"].kpuzzle();
  const solved = kpuzzle.defaultPattern();
  const turns = ["", "U", "U2", "U'"];
  for (const stage of cfopStages) {
    for (const entry of cfopCases[stage]) {
      const start = solved.applyAlg(Alg.fromString(entry.algorithms[0]).invert());
      for (const notation of entry.algorithms) {
        const parsed = await validateNotation(notation, "3x3x3");
        const end = start.applyAlg(parsed!.alg);
        const message = `${stage} ${entry.key}: ${notation}`;
        if (stage === "PLL") {
          expect(turns.some((turn) => end.applyAlg(turn).isIdentical(solved)), message).toBe(true);
          continue;
        }
        const { EDGES, CORNERS, CENTERS } = end.patternData;
        expect(CENTERS.pieces.every((piece, index) => piece === index), message).toBe(true);
        for (const orbit of [EDGES, CORNERS]) {
          expect(orbit.pieces.slice(4).every((piece, index) => piece === index + 4), message).toBe(true);
          expect((stage === "OLL" ? orbit.orientation : orbit.orientation.slice(4)).every((value) => value === 0), message)
            .toBe(true);
        }
      }
    }
  }
});
