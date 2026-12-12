import data from "./cfop.json";
import { newId, type Collection, type Group } from "@/types";

export const cfopMethodId = "builtin-cfop";
export const cfopPuzzleId = "builtin-cfop-3x3";
export const cfopStages = ["F2L", "OLL", "PLL"] as const;
export type CfopStage = (typeof cfopStages)[number];
export const cfopCases = data;

function stagePrefix(stage: CfopStage) {
  return `${cfopMethodId}:${stage}:`;
}

export function courseStageGroup(groups: Group[], stage: CfopStage) {
  const prefix = stagePrefix(stage);
  return groups.find((group) => group.methodId === cfopMethodId && group.id.startsWith(prefix));
}

export function createCfopCourse(): Collection {
  const date = new Date().toISOString();
  const course: Collection = {
    schemaVersion: 1,
    puzzles: [{ id: cfopPuzzleId, name: "3×3 · CFOP course", puzzleType: "3x3x3" }],
    methods: [{ id: cfopMethodId, name: "CFOP", puzzleId: cfopPuzzleId }],
    groups: [],
    cases: [],
  };
  for (const [position, stage] of cfopStages.entries()) {
    const stageId = stagePrefix(stage) + newId();
    course.groups.push({ id: stageId, methodId: cfopMethodId, parentId: null, name: stage, position });
    const families = new Map<string, string>();
    for (const entry of cfopCases[stage]) {
      let groupId = families.get(entry.family);
      if (!groupId) {
        groupId = newId();
        course.groups.push({
          id: groupId, methodId: cfopMethodId, parentId: stageId, name: entry.family, position: families.size,
        });
        families.set(entry.family, groupId);
      }
      const variants = entry.algorithms.map((notation) => ({ id: newId(), notation }));
      const caseName = stage === "PLL" ? `${entry.key} Perm` : `${stage} ${entry.key}`;
      course.cases.push({
        id: newId(), name: entry.label ? `${caseName} · ${entry.label}` : caseName,
        groupId, description: "", notes: "", setup: "", status: "not-learned",
        favorite: false, tags: [stage, entry.family], createdAt: date, updatedAt: date,
        preferredVariantId: variants[0].id, variants,
      });
    }
  }
  return course;
}
