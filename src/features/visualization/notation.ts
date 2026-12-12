import { Alg, Commutator, Conjugate, Grouping, Move } from "cubing/alg";
import { puzzles } from "cubing/puzzles";
import type { TwistyPlayerConfig } from "cubing/twisty";

export type PuzzleType = keyof typeof puzzles & NonNullable<TwistyPlayerConfig["puzzle"]>;
export const puzzleTypes = (Object.keys(puzzles) as PuzzleType[]).sort((a, b) =>
  puzzles[a].fullName.localeCompare(puzzles[b].fullName, undefined, { numeric: true }),
);
export const puzzleTypeLabel = (id: PuzzleType) => puzzles[id].fullName;

export function isPuzzleType(id: string | null): id is PuzzleType {
  return id !== null && Object.hasOwn(puzzles, id);
}

const expansionLimit = 1000;

function expansionCost(alg: Alg): number {
  let total = 0;
  for (const node of alg.childAlgNodes()) {
    if (node instanceof Grouping) {
      total += Math.abs(node.amount) * expansionCost(node.alg);
    } else if (node instanceof Commutator || node instanceof Conjugate) {
      total += 2 * expansionCost(node.A) + (node instanceof Commutator ? 2 : 1) * expansionCost(node.B);
    } else {
      total += 1;
    }
    if (total > expansionLimit) throw new Error("Notation expands to more than 1,000 elements.");
  }
  return Math.max(total, 1);
}

function parse(notation: string) {
  if (notation.length > 32_000) throw new Error("Notation exceeds 32,000 characters.");
  const source = Alg.fromString(notation.replaceAll("’", "'").replaceAll("′", "'"));
  expansionCost(source);
  const moves = [...source.experimentalLeafMoves()];
  if (!moves.length) throw new Error("Enter at least one move.");
  return moves;
}

export function moveCount(notation: string): number | null {
  try {
    return parse(notation).length;
  } catch {
    return null;
  }
}

export async function validateNotation(notation: string, type: string | null) {
  if (!notation.trim()) throw new Error("Enter an algorithm.");
  if (!isPuzzleType(type)) return null;
  const moves = parse(notation);
  const kpuzzle = await puzzles[type].kpuzzle();
  const validMoves = moves.map((move) => {
    try {
      kpuzzle.moveToTransformation(move);
      return move;
    } catch {
      const wide = type === "3x3x3" && /^(?:2)?([RLUDFB])w(.*)$/.exec(move.toString());
      if (wide) {
        const alias = Move.fromString(wide[1].toLowerCase() + wide[2]);
        kpuzzle.moveToTransformation(alias);
        return alias;
      }
      throw new Error(`“${move}” is not a valid move for ${puzzles[type].fullName}.`);
    }
  });
  return { moves, alg: new Alg(validMoves), kpuzzle };
}

export async function validateCaseNotation(
  item: { name: string; variants: { notation: string }[]; setup: string },
  type: string | null,
) {
  for (const [index, variant] of item.variants.entries()) {
    try {
      await validateNotation(variant.notation, type);
    } catch (error) {
      throw new Error(`${item.name}, variant ${index + 1} — ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (item.setup.trim()) {
    try {
      await validateNotation(item.setup, type);
    } catch (error) {
      throw new Error(`${item.name}, setup — ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
