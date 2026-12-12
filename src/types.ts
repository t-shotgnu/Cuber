export const statuses = ["not-learned", "learning", "learned", "mastered"] as const;
export type Status = (typeof statuses)[number];
export const statusLabels: Record<Status, string> = {
  "not-learned": "Not learned", learning: "Learning", learned: "Learned", mastered: "Mastered",
};

export interface Puzzle { id: string; name: string; puzzleType: string | null }
export interface Method { id: string; puzzleId: string; name: string }
export interface Group {
  id: string;
  methodId: string;
  parentId: string | null;
  name: string;
  position: number;
}
export interface Variant { id: string; notation: string }
export interface AlgorithmCase {
  id: string;
  groupId: string;
  name: string;
  description: string;
  notes: string;
  status: Status;
  setup: string;
  tags: string[];
  favorite: boolean;
  preferredVariantId: string;
  createdAt: string;
  updatedAt: string;
  variants: Variant[];
}
export interface Collection {
  schemaVersion: 1;
  puzzles: Puzzle[];
  methods: Method[];
  groups: Group[];
  cases: AlgorithmCase[];
}
export const emptyCollection: Collection = {
  schemaVersion: 1, puzzles: [], methods: [], groups: [], cases: [],
};
export const preferred = (item: AlgorithmCase) =>
  item.variants.find((variant) => variant.id === item.preferredVariantId) ?? item.variants[0];
export const newId = () => crypto.randomUUID();
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);
