import moveGroupSql from "./move-group.sql?raw";
import Database from "@tauri-apps/plugin-sql";
import type { AlgorithmCase, Collection, Group, Method, Puzzle } from "@/types";

let connection: Promise<Database> | undefined;
function database() {
  connection ??= Database.load("sqlite:cuber.db").catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

export async function loadCollection(): Promise<Collection> {
  const db = await database();
  const [foreignKeys] = await db.select<{ foreign_keys: number }[]>("PRAGMA foreign_keys");
  if (foreignKeys?.foreign_keys !== 1) throw new Error("SQLite foreign keys are disabled.");
  // SQLite scalar subqueries can return JSON as plain text. Re-tag each array at its point of use.
  const [row] = await db.select<{ collection: string }[]>(`
    SELECT json_object(
      'schemaVersion', 1,
      'puzzles', json((SELECT json_group_array(json_object(
        'id', id, 'name', name, 'puzzleType', puzzle_type
      )) FROM puzzles)),
      'methods', json((SELECT json_group_array(json_object(
        'id', id, 'name', name, 'puzzleId', puzzle_id
      )) FROM methods)),
      'groups', json((SELECT json_group_array(json_object(
        'id', id, 'name', name, 'methodId', method_id, 'parentId', parent_id, 'position', position
      )) FROM algorithm_groups)),
      'cases', json((SELECT json_group_array(json_object(
        'id', c.id, 'groupId', c.group_id, 'name', c.name, 'description', c.description,
        'notes', c.notes, 'status', c.status, 'setup', c.setup, 'tags', json(c.tags),
        'favorite', json(CASE c.favorite WHEN 1 THEN 'true' ELSE 'false' END),
        'preferredVariantId', c.preferred_variant_id, 'createdAt', c.created_at, 'updatedAt', c.updated_at,
        'variants', json((SELECT json_group_array(json_object('id', v.id, 'notation', v.notation))
          FROM (SELECT id, notation FROM algorithm_variants WHERE case_id = c.id ORDER BY position) v))
      )) FROM algorithm_cases c))
    ) AS collection
  `);
  return JSON.parse(row.collection) as Collection;
}

async function execute(sql: string, values: (string | number | null)[]) {
  const db = await database();
  await db.execute(sql, values);
}

export const savePuzzle = (item: Puzzle) => execute(`
  INSERT INTO puzzles (id,name,puzzle_type) VALUES ($1,$2,$3)
  ON CONFLICT(id) DO UPDATE SET name=excluded.name, puzzle_type=excluded.puzzle_type
`, [item.id, item.name, item.puzzleType]);

export const saveMethod = (item: Method) => execute(`
  INSERT INTO methods (id,puzzle_id,name) VALUES ($1,$2,$3)
  ON CONFLICT(id) DO UPDATE SET name=excluded.name
`, [item.id, item.puzzleId, item.name]);

export const saveGroup = (item: Group) => execute(`
  INSERT INTO algorithm_groups (id,method_id,parent_id,name,position)
  VALUES ($1,$2,$3,$4,COALESCE(
    (SELECT position FROM algorithm_groups WHERE id=$1 AND parent_id IS $3),
    (SELECT max(position) + 1 FROM algorithm_groups WHERE method_id=$2 AND parent_id IS $3), 0
  ))
  ON CONFLICT(id) DO UPDATE SET parent_id=excluded.parent_id, name=excluded.name, position=excluded.position
`, [item.id, item.methodId, item.parentId, item.name]);

export const reorderGroups = (siblings: Group[]) => execute(`
  UPDATE algorithm_groups
  SET position=(SELECT key FROM json_each($1) WHERE value = algorithm_groups.id)
  WHERE id IN (SELECT value FROM json_each($1))
`, [JSON.stringify(siblings.map((item) => item.id))]);

export const deletePuzzle = (id: string) => execute("DELETE FROM puzzles WHERE id=$1", [id]);
export const deleteMethod = (id: string) => execute("DELETE FROM methods WHERE id=$1", [id]);
export const deleteGroup = (id: string) => execute("DELETE FROM group_removal WHERE id=$1", [id]);
export const deleteCase = (id: string) => execute("DELETE FROM algorithm_cases WHERE id=$1", [id]);
export const saveCase = (item: AlgorithmCase) =>
  execute("INSERT INTO case_write (data) VALUES ($1)", [JSON.stringify(item)]);
export const importCollection = (item: Collection) =>
  execute("INSERT INTO collection_import (data) VALUES ($1)", [JSON.stringify(item)]);
export const installCourse = (item: Collection, puzzleId: string, methodId: string) => execute(`
  INSERT INTO collection_import (data)
  SELECT CASE WHEN EXISTS (SELECT 1 FROM puzzles WHERE id = $2)
    THEN json_set($1, '$.puzzles', json_array()) ELSE $1 END
  WHERE NOT EXISTS (SELECT 1 FROM methods WHERE id = $3)
`, [JSON.stringify(item), puzzleId, methodId]);

export const setCaseStatus = (id: string, status: AlgorithmCase["status"]) =>
  execute("UPDATE algorithm_cases SET status=$2, updated_at=$3 WHERE id=$1",
    [id, status, new Date().toISOString()]);
export const setCaseFavorite = (id: string, favorite: boolean) =>
  execute("UPDATE algorithm_cases SET favorite=$2, updated_at=$3 WHERE id=$1",
    [id, Number(favorite), new Date().toISOString()]);
export const setPreferred = (id: string, variantId: string) =>
  execute("UPDATE algorithm_cases SET preferred_variant_id=$2, updated_at=$3 WHERE id=$1",
    [id, variantId, new Date().toISOString()]);

export const moveGroupTree = (item: Group) =>
  execute(moveGroupSql, [item.id, item.methodId, item.parentId, item.name]);
