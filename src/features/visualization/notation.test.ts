import { expect, it } from "vitest";
import { moveCount, validateNotation } from "./notation";

it("expands grouped syntax and treats a double turn as one animated move", async () => {
  const result = await validateNotation("(R U’)2 [R2, U]", "3x3x3");
  expect(result?.moves.map(String).slice(0, 4)).toEqual(["R", "U'", "R", "U'"]);
  expect(result?.moves).toHaveLength(8);
  expect(moveCount("R2 U")).toBe(2);
});

it("validates puzzle-specific moves and permits text-only custom notation", async () => {
  await expect(validateNotation("Rw M x", "3x3x3")).resolves.not.toBeNull();
  await expect(validateNotation("3Rw", "5x5x5")).resolves.not.toBeNull();
  await expect(validateNotation("R 4Rw", "2x2x2")).rejects.toThrow(/valid move/);
  await expect(validateNotation("(R", "3x3x3")).rejects.toThrow();
  await expect(validateNotation("(R U)999999", "3x3x3")).rejects.toThrow(/1,000/);
  await expect(validateNotation("custom ↻ right", null)).resolves.toBeNull();
});
