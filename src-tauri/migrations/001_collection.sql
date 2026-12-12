CREATE TABLE puzzles (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    puzzle_type TEXT
) STRICT;

CREATE TABLE methods (
    id TEXT PRIMARY KEY NOT NULL,
    puzzle_id TEXT NOT NULL REFERENCES puzzles(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0)
) STRICT;

CREATE TABLE algorithm_groups (
    id TEXT PRIMARY KEY NOT NULL,
    method_id TEXT NOT NULL REFERENCES methods(id) ON DELETE CASCADE,
    parent_id TEXT,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    position INTEGER NOT NULL CHECK (position >= 0),
    UNIQUE (id, method_id),
    CHECK (parent_id IS NULL OR parent_id <> id),
    FOREIGN KEY (parent_id, method_id) REFERENCES algorithm_groups(id, method_id)
        DEFERRABLE INITIALLY DEFERRED
) STRICT;

CREATE TABLE algorithm_cases (
    id TEXT PRIMARY KEY NOT NULL,
    group_id TEXT NOT NULL REFERENCES algorithm_groups(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    description TEXT NOT NULL,
    notes TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('not-learned','learning','learned','mastered')),
    setup TEXT NOT NULL,
    tags TEXT NOT NULL CHECK (json_valid(tags) AND json_type(tags) = 'array'),
    favorite INTEGER NOT NULL CHECK (favorite IN (0,1)),
    preferred_variant_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (preferred_variant_id, id) REFERENCES algorithm_variants(id, case_id)
        DEFERRABLE INITIALLY DEFERRED
) STRICT;

CREATE TABLE algorithm_variants (
    id TEXT PRIMARY KEY NOT NULL,
    case_id TEXT NOT NULL REFERENCES algorithm_cases(id) ON DELETE CASCADE,
    notation TEXT NOT NULL CHECK (length(trim(notation)) > 0),
    position INTEGER NOT NULL CHECK (position >= 0),
    UNIQUE (id, case_id),
    UNIQUE (case_id, position)
) STRICT;

CREATE INDEX methods_by_puzzle ON methods(puzzle_id);
CREATE INDEX groups_by_parent ON algorithm_groups(method_id, parent_id, position);
CREATE INDEX cases_by_group ON algorithm_cases(group_id);

CREATE TRIGGER reject_group_cycle_insert BEFORE INSERT ON algorithm_groups
WHEN NEW.parent_id IS NOT NULL AND NEW.id IN (
    WITH RECURSIVE ancestors(id) AS (
        SELECT NEW.parent_id UNION
        SELECT g.parent_id FROM algorithm_groups g JOIN ancestors a ON g.id = a.id
        WHERE g.parent_id IS NOT NULL
    ) SELECT id FROM ancestors
)
BEGIN
    SELECT RAISE(ABORT, 'A group cannot be its own ancestor.');
END;

CREATE TRIGGER reject_group_cycle_update BEFORE UPDATE OF parent_id ON algorithm_groups
WHEN NEW.parent_id IS NOT NULL AND NEW.id IN (
    WITH RECURSIVE ancestors(id) AS (
        SELECT NEW.parent_id UNION
        SELECT g.parent_id FROM algorithm_groups g JOIN ancestors a ON g.id = a.id
        WHERE g.parent_id IS NOT NULL
    ) SELECT id FROM ancestors
)
BEGIN
    SELECT RAISE(ABORT, 'A group cannot be moved into itself or a descendant.');
END;

-- Each write to these views is one implicit SQLite transaction on one pooled connection.
CREATE VIEW group_removal AS SELECT id FROM algorithm_groups;
CREATE TRIGGER remove_group_tree INSTEAD OF DELETE ON group_removal
BEGIN
    DELETE FROM algorithm_groups WHERE id IN (
        WITH RECURSIVE subtree(id) AS (
            SELECT OLD.id UNION ALL
            SELECT g.id FROM algorithm_groups g JOIN subtree s ON g.parent_id = s.id
        ) SELECT id FROM subtree
    );
END;

CREATE VIEW case_write AS SELECT NULL AS data WHERE 0;
CREATE TRIGGER save_case INSTEAD OF INSERT ON case_write
BEGIN
    INSERT INTO algorithm_cases
      (id,group_id,name,description,notes,status,setup,tags,favorite,preferred_variant_id,created_at,updated_at)
    VALUES (
        json_extract(NEW.data,'$.id'), json_extract(NEW.data,'$.groupId'), json_extract(NEW.data,'$.name'),
        json_extract(NEW.data,'$.description'), json_extract(NEW.data,'$.notes'), json_extract(NEW.data,'$.status'),
        json_extract(NEW.data,'$.setup'), json_extract(NEW.data,'$.tags'), json_extract(NEW.data,'$.favorite'),
        json_extract(NEW.data,'$.preferredVariantId'), json_extract(NEW.data,'$.createdAt'), json_extract(NEW.data,'$.updatedAt')
    )
    ON CONFLICT(id) DO UPDATE SET group_id=excluded.group_id, name=excluded.name,
        description=excluded.description, notes=excluded.notes, status=excluded.status,
        setup=excluded.setup, tags=excluded.tags, favorite=excluded.favorite,
        preferred_variant_id=excluded.preferred_variant_id, updated_at=excluded.updated_at;

    DELETE FROM algorithm_variants WHERE case_id = json_extract(NEW.data,'$.id');
    INSERT INTO algorithm_variants (id,case_id,notation,position)
    SELECT json_extract(value,'$.id'), json_extract(NEW.data,'$.id'), json_extract(value,'$.notation'), key
    FROM json_each(NEW.data,'$.variants');
END;

CREATE VIEW collection_import AS SELECT NULL AS data WHERE 0;
CREATE TRIGGER import_collection INSTEAD OF INSERT ON collection_import
BEGIN
    INSERT INTO puzzles (id,name,puzzle_type)
    SELECT json_extract(value,'$.id'), json_extract(value,'$.name'), json_extract(value,'$.puzzleType')
    FROM json_each(NEW.data,'$.puzzles');

    INSERT INTO methods (id,puzzle_id,name)
    SELECT json_extract(value,'$.id'), json_extract(value,'$.puzzleId'), json_extract(value,'$.name')
    FROM json_each(NEW.data,'$.methods');

    INSERT INTO algorithm_groups (id,method_id,parent_id,name,position)
    SELECT json_extract(value,'$.id'), json_extract(value,'$.methodId'), json_extract(value,'$.parentId'),
        json_extract(value,'$.name'), json_extract(value,'$.position')
    FROM json_each(NEW.data,'$.groups');

    INSERT INTO algorithm_cases
      (id,group_id,name,description,notes,status,setup,tags,favorite,preferred_variant_id,created_at,updated_at)
    SELECT json_extract(value,'$.id'),json_extract(value,'$.groupId'),json_extract(value,'$.name'),
        json_extract(value,'$.description'),json_extract(value,'$.notes'),json_extract(value,'$.status'),json_extract(value,'$.setup'),
        json_extract(value,'$.tags'),json_extract(value,'$.favorite'),json_extract(value,'$.preferredVariantId'),
        json_extract(value,'$.createdAt'),json_extract(value,'$.updatedAt')
    FROM json_each(NEW.data,'$.cases');

    INSERT INTO algorithm_variants (id,case_id,notation,position)
    SELECT json_extract(v.value,'$.id'), json_extract(c.value,'$.id'), json_extract(v.value,'$.notation'), v.key
    FROM json_each(NEW.data,'$.cases') c, json_each(c.value,'$.variants') v;
END;
