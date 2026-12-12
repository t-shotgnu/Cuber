WITH RECURSIVE subtree(id) AS (
    SELECT $1 UNION ALL
    SELECT g.id FROM algorithm_groups g JOIN subtree s ON g.parent_id=s.id
)
UPDATE algorithm_groups SET
    method_id=$2,
    parent_id=CASE WHEN id=$1 THEN $3 ELSE parent_id END,
    name=CASE WHEN id=$1 THEN $4 ELSE name END,
    position=CASE WHEN id=$1 THEN COALESCE(
        (SELECT max(position) + 1 FROM algorithm_groups WHERE method_id=$2 AND parent_id IS $3), 0
    ) ELSE position END
WHERE id IN (SELECT id FROM subtree);
