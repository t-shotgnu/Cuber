import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ArrowDown, ArrowUp, Box, ChevronRight, Folder, Layers, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SelectField } from "@/components/ui/select";
import { statusOptions } from "@/components/status";
import { Sidebar, type StructureKind, type View } from "@/components/sidebar";
import { StructureEditor, type StructureInput } from "@/components/structure-editor";
import { ProgressSummary } from "@/components/progress";
import { CaseEditor, type Destination } from "@/features/algorithms/case-editor";
import { CaseList } from "@/features/algorithms/case-list";
import { CaseDetails } from "@/features/algorithms/case-details";
import { Courses } from "@/features/courses/courses";
import { cfopMethodId, cfopPuzzleId, cfopStages, courseStageGroup, createCfopCourse, type CfopStage } from "@/features/courses/cfop";
import { filterCases, sorts, type Sort } from "@/features/algorithms/search";
import { ancestorGroups, descendants, indexGroups } from "@/features/groups/hierarchy";
import { calculateProgress, caseProgress } from "@/features/progress/progress";
import { defaultFontSize, fontSizes, SettingsView, type FontSize, type Theme } from "@/features/settings/settings";
import { copyCollection, decodeCollection, encodeCollection } from "@/features/settings/transfer";
import { examples } from "@/features/settings/examples";
import { validateCaseNotation } from "@/features/visualization/notation";
import { defaultCrossColor, isCrossColor, type CrossColor } from "@/features/visualization/cross-color";
import type { DiagramStage } from "@/features/visualization/case-diagram";
import * as db from "@/database/collection";
import { emptyCollection, errorMessage, newId, type AlgorithmCase, type Collection, type Group, type Status } from "@/types";

type Editor =
  | { kind: "structure"; id: string; initial: StructureInput; existing: boolean }
  | { kind: "case"; item: AlgorithmCase; title: string }
  | { kind: "delete"; name: string; cascade: boolean; action: () => Promise<void> }
  | { kind: "import"; collection: Collection }
  | { kind: "examples" };

function blankCase(groupId: string): AlgorithmCase {
  const preferredVariantId = newId();
  const date = new Date().toISOString();
  return {
    id: newId(), groupId, name: "", description: "", notes: "", status: "not-learned",
    setup: "", tags: [], favorite: false, createdAt: date, updatedAt: date,
    preferredVariantId, variants: [{ id: preferredVariantId, notation: "" }],
  };
}

function cloneCase(item: AlgorithmCase): AlgorithmCase {
  const fresh = blankCase(item.groupId);
  const variants = item.variants.map((variant) => ({ ...variant, id: newId() }));
  const preferredIndex = item.variants.findIndex((variant) => variant.id === item.preferredVariantId);
  return {
    ...item, id: fresh.id, name: item.name + " (copy)", createdAt: fresh.createdAt,
    updatedAt: fresh.updatedAt, preferredVariantId: variants[preferredIndex].id, variants,
  };
}

export default function App() {
  const [collection, setCollection] = useState(emptyCollection);
  const [ready, setReady] = useState(false);
  const [puzzleId, setPuzzleId] = useState(() => localStorage.getItem("cuber-puzzle") ?? "");
  const [view, setView] = useState<View>({ kind: "all" });
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string>();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status | "">("");
  const [sort, setSort] = useState<Sort>("name");
  const [theme, setTheme] = useState<Theme>(() => localStorage.getItem("cuber-theme") === "light" ? "light" : "dark");
  const [fontSize, setFontSize] = useState<FontSize>(() => {
    const saved = localStorage.getItem("cuber-font-size");
    return fontSizes.find((size) => size === saved) ?? defaultFontSize;
  });
  const [crossColor, setCrossColor] = useState<CrossColor>(() => {
    const saved = localStorage.getItem("cuber-cross-color");
    return isCrossColor(saved) ? saved : defaultCrossColor;
  });
  const [editor, setEditor] = useState<Editor>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const operation = useRef(false);
  const search = useRef<HTMLInputElement>(null);
  const caseScroll = useRef<HTMLDivElement>(null);

  async function reload() {
    setError("");
    try {
      setCollection(await db.loadCollection());
      setReady(true);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  useEffect(() => { void reload(); }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("cuber-theme", theme);
  }, [theme]);
  useLayoutEffect(() => {
    document.documentElement.style.setProperty("--ui-font-size", `${fontSize}px`);
    localStorage.setItem("cuber-font-size", fontSize);
  }, [fontSize]);
  useEffect(() => { localStorage.setItem("cuber-cross-color", crossColor); }, [crossColor]);
  useEffect(() => { localStorage.setItem("cuber-puzzle", puzzleId); }, [puzzleId]);
  useEffect(() => {
    function shortcuts(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        if (!search.current || editor) return;
        event.preventDefault();
        search.current.focus();
      }
    }
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, [editor]);

  function run(action: () => Promise<void>) {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    void action().catch((cause: unknown) => setError(errorMessage(cause))).finally(() => {
      operation.current = false;
      setBusy(false);
    });
  }

  function change(action: () => Promise<void>, after?: () => void) {
    run(async () => {
      await action();
      setCollection(await db.loadCollection());
      after?.();
    });
  }

  const hierarchy = useMemo(() => indexGroups(collection.groups), [collection.groups]);
  const progress = useMemo(() => calculateProgress(collection), [collection]);
  const puzzles = useMemo(() => [...collection.puzzles].sort((a, b) => a.name.localeCompare(b.name)), [collection.puzzles]);
  const puzzle = puzzles.find((item) => item.id === puzzleId);
  const methods = collection.methods.filter((item) => item.puzzleId === puzzle?.id)
    .sort((a, b) => a.name.localeCompare(b.name));
  const group = view.kind === "group" ? hierarchy.byId.get(view.id) : undefined;
  const method = methods.find((item) => item.id === (view.kind === "method" ? view.id : group?.methodId));

  const destinations = useMemo(() => {
    const methodById = new Map(collection.methods.map((item) => [item.id, item]));
    const puzzleById = new Map(collection.puzzles.map((item) => [item.id, item]));
    return collection.groups.map((item): Destination => {
      const owner = methodById.get(item.methodId)!;
      const puzzle = puzzleById.get(owner.puzzleId)!;
      return {
        id: item.id, puzzleType: puzzle.puzzleType,
        label: [puzzle.name, owner.name, ...ancestorGroups(hierarchy.byId, item.id).map((part) => part.name)].join(" / "),
      };
    }).sort((a, b) => a.label.localeCompare(b.label));
  }, [collection, hierarchy]);
  const labels = useMemo(() => new Map(destinations.map((item) => [item.id, item.label])), [destinations]);
  const diagramStages = useMemo(() => {
    const stages = new Map<string, DiagramStage>();
    for (const destination of destinations) {
      if (destination.puzzleType !== "3x3x3") continue;
      const names = ancestorGroups(hierarchy.byId, destination.id).map((entry) => entry.name.trim().toUpperCase());
      const stage = names.reverse().find((name) => name === "F2L" || name === "OLL" || name === "PLL");
      if (stage) stages.set(destination.id, stage);
    }
    return stages;
  }, [destinations, hierarchy]);
  const inPll = group !== undefined && diagramStages.get(group.id) === "PLL";

  const scope = group ? descendants(hierarchy.children, group.id) : null;
  const methodIds = new Set(methods.map((item) => item.id));
  const scopedCases = collection.cases.filter((item) => {
    const owner = hierarchy.byId.get(item.groupId);
    if (!owner || (puzzle && !methodIds.has(owner.methodId))) return false;
    if (view.kind === "favorites" && !item.favorite) return false;
    if (scope) return scope.has(item.groupId);
    return !method || owner.methodId === method.id;
  });
  const filtered = filterCases(scopedCases, query, status, sort);
  const selected = filtered.find((item) => item.id === selectedId);
  const title = view.kind === "settings" ? "Settings" : view.kind === "courses" ? "Courses" : group?.name ?? method?.name ??
    (view.kind === "favorites" ? "Favorites" : "All algorithms");
  const progressTotal = ((group || method) && progress.get((group ?? method)!.id)) || caseProgress(scopedCases);

  function chooseView(next: View) {
    setView(next);
    setSelectedId(undefined);
    setStatus("");
    setQuery("");
  }
  function choosePuzzle(id: string) {
    setPuzzleId(id);
    chooseView({ kind: "all" });
  }
  function reveal(ids: string[]) {
    setExpanded((current) => new Set([...current, ...ids]));
  }
  function toggle(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function openStructure(kind: StructureKind, existing = false) {
    setError("");
    if (kind === "puzzle") {
      const original = existing ? puzzle : undefined;
      setEditor({ kind: "structure", id: original?.id ?? newId(), existing,
        initial: { kind, name: original?.name ?? "", puzzleType: original?.puzzleType ?? null } });
    }
    if (kind === "method") {
      const original = existing ? method : undefined;
      if (!puzzle) return;
      setEditor({ kind: "structure", id: original?.id ?? newId(), existing, initial: { kind, name: original?.name ?? "" } });
    }
    if (kind === "group") {
      const original = existing ? group : undefined;
      const parent = original ? original.parentId ?? original.methodId : group?.id ?? method?.id ?? methods[0]?.id;
      if (!parent) return;
      setEditor({ kind: "structure", id: original?.id ?? newId(), existing,
        initial: { kind, name: original?.name ?? "", parent } });
    }
  }
  const editingStructure = editor?.kind === "structure" ? editor : undefined;
  const blockedParents = editingStructure?.initial.kind === "group" && editingStructure.existing
    ? descendants(hierarchy.children, editingStructure.id) : new Set<string>();
  const parents = [
    ...methods.map((item) => ({ id: item.id, label: item.name })),
    ...destinations.filter((item) => !blockedParents.has(item.id) && methodIds.has(hierarchy.byId.get(item.id)!.methodId)),
  ];

  function saveStructure(input: StructureInput) {
    if (!editingStructure) return;
    const { id } = editingStructure;
    if (input.kind === "puzzle") {
      change(async () => {
        if (input.puzzleType !== puzzle?.puzzleType && editingStructure.existing) {
          for (const item of collection.cases) {
            if (methodIds.has(hierarchy.byId.get(item.groupId)!.methodId)) await validateCaseNotation(item, input.puzzleType);
          }
        }
        await db.savePuzzle({ id, name: input.name, puzzleType: input.puzzleType });
      }, () => {
        if (!editingStructure.existing) choosePuzzle(id);
        setEditor(undefined);
      });
    } else if (input.kind === "method" && puzzle) {
      change(() => db.saveMethod({ id, name: input.name, puzzleId: puzzle.id }), () => {
        chooseView({ kind: "method", id });
        reveal([id]);
        setEditor(undefined);
      });
    } else if (input.kind === "group") {
      const parent = hierarchy.byId.get(input.parent);
      const methodId = parent?.methodId ?? input.parent;
      const original = hierarchy.byId.get(id);
      const item: Group = { id, name: input.name, methodId, parentId: parent?.id ?? null, position: 0 };
      change(() => original && original.methodId !== methodId ? db.moveGroupTree(item) : db.saveGroup(item), () => {
        chooseView({ kind: "group", id });
        reveal([methodId, ...ancestorGroups(hierarchy.byId, parent?.id ?? "").map((entry) => entry.id)]);
        setEditor(undefined);
      });
    }
  }
  function reorder(direction: number) {
    if (!group) return;
    const siblings = [...(hierarchy.children.get(group.parentId ?? group.methodId) ?? [])];
    const index = siblings.findIndex((item) => item.id === group.id);
    const target = index + direction;
    if (target < 0 || target >= siblings.length) return;
    [siblings[index], siblings[target]] = [siblings[target], siblings[index]];
    change(() => db.reorderGroups(siblings));
  }
  function openCase(item: AlgorithmCase, label: string) {
    setError("");
    setEditor({ kind: "case", item, title: label });
  }
  function saveCase(item: AlgorithmCase) {
    const destination = destinations.find((entry) => entry.id === item.groupId);
    if (!destination) return;
    change(async () => {
      await validateCaseNotation(item, destination.puzzleType);
      await db.saveCase(item);
    }, () => {
      const owner = hierarchy.byId.get(item.groupId)!;
      const puzzleId = collection.methods.find((entry) => entry.id === owner.methodId)!.puzzleId;
      setPuzzleId(puzzleId);
      chooseView({ kind: "group", id: owner.id });
      reveal([owner.methodId, ...ancestorGroups(hierarchy.byId, owner.id).map((entry) => entry.id)]);
      setSelectedId(item.id);
      setEditor(undefined);
    });
  }
  function confirmDelete(name: string, action: () => Promise<void>, cascade = true) {
    setEditor({ kind: "delete", name, action, cascade });
    setError("");
  }
  function closeEditor() {
    setEditor(undefined);
    setError("");
  }
  function append(incoming: Collection) {
    const copy = copyCollection(incoming);
    change(() => db.importCollection(copy), () => {
      choosePuzzle(copy.puzzles[0]?.id ?? "");
      reveal(copy.methods.map((item) => item.id));
      setEditor(undefined);
      setNotice(`Added ${copy.cases.length} algorithm ${copy.cases.length === 1 ? "case" : "cases"}.`);
    });
  }
  const installedCourse = collection.methods.find((item) => item.id === cfopMethodId);
  function openCourse(stage?: CfopStage) {
    function showCourse(source: Collection) {
      const entry = source.methods.find((item) => item.id === cfopMethodId)!;
      const lesson = stage ? courseStageGroup(source.groups, stage) : undefined;
      setPuzzleId(entry.puzzleId);
      chooseView(lesson ? { kind: "group", id: lesson.id } : { kind: "method", id: entry.id });
      reveal([entry.id, ...source.groups.filter((item) => item.methodId === entry.id && !item.parentId).map((item) => item.id)]);
    }
    if (installedCourse) {
      showCourse(collection);
      return;
    }
    run(async () => {
      await db.installCourse(createCfopCourse(), cfopPuzzleId, cfopMethodId);
      const saved = await db.loadCollection();
      setCollection(saved);
      showCourse(saved);
    });
  }
  const favorite = (item: AlgorithmCase) => change(() => db.setCaseFavorite(item.id, !item.favorite));
  const updateStatus = (id: string, value: Status) => change(() => db.setCaseStatus(id, value));
  const defaultGroup = group?.id ?? destinations.find((item) => {
    const owner = hierarchy.byId.get(item.id)!;
    return method ? owner.methodId === method.id : !puzzle || methodIds.has(owner.methodId);
  })?.id;
  const siblings = group ? hierarchy.children.get(group.parentId ?? group.methodId) ?? [] : [];
  const siblingIndex = siblings.findIndex((item) => item.id === group?.id);

  useLayoutEffect(() => {
    caseScroll.current?.scrollTo({ top: 0 });
  }, [view.kind, group?.id, method?.id, puzzleId, query, status, sort]);

  return <div className="app-shell">
    <Sidebar puzzles={puzzles} puzzle={puzzle} methods={methods} children={hierarchy.children} progress={progress}
      expanded={expanded} view={view} busy={busy || !ready} onPuzzle={choosePuzzle} onView={chooseView} toggle={toggle}
      add={openStructure} editPuzzle={() => openStructure("puzzle", true)} />
    <main className="workspace">
      <header className="breadcrumbs" aria-label="Breadcrumb">
        <Box size={15} />
        <button onClick={() => chooseView({ kind: "all" })}>Collection</button>
        {puzzle && view.kind !== "settings" && view.kind !== "courses" && <><ChevronRight size={12} />
          <button onClick={() => chooseView({ kind: "all" })}>{puzzle.name}</button></>}
        {method && <><ChevronRight size={12} />
          <button onClick={() => chooseView({ kind: "method", id: method.id })}>{method.name}</button></>}
        {group && ancestorGroups(hierarchy.byId, group.id).map((part) => <span className="crumb" key={part.id}>
          <ChevronRight size={12} /><button onClick={() => chooseView({ kind: "group", id: part.id })}>{part.name}</button>
        </span>)}
        {(view.kind === "settings" || view.kind === "favorites" || view.kind === "courses") && <><ChevronRight size={12} /><span>{title}</span></>}
      </header>
      {!editor && (error || notice) && <div className={`banner ${error ? "error" : ""}`} role={error ? "alert" : "status"}>
        <span>{error || notice}</span>
        {!ready && error ? <Button variant="outline" size="sm" onClick={() => void reload()}>Retry</Button> :
          <Button variant="ghost" size="icon" aria-label="Dismiss message" onClick={() => { setError(""); setNotice(""); }}><X size={15} /></Button>}
      </div>}
      {!ready ? <div className="empty" role="status">{error ? "Collection unavailable" : "Opening collection…"}</div>
        : view.kind === "courses" ? <Courses started={Boolean(installedCourse)} busy={busy} open={openCourse}
          progress={Object.fromEntries(cfopStages.map((stage) => {
            const lesson = courseStageGroup(collection.groups, stage);
            return [stage, lesson ? progress.get(lesson.id) : undefined];
          }))} />
        : view.kind === "settings" ? <div className="main-pane">
          <h1>Settings</h1>
          <SettingsView theme={theme} setTheme={setTheme} fontSize={fontSize} setFontSize={setFontSize}
            crossColor={crossColor} setCrossColor={setCrossColor}
            busy={busy} onExamples={() => setEditor({ kind: "examples" })}
            onImport={(file) => run(async () => setEditor({ kind: "import", collection: await decodeCollection(await file.text()) }))}
            onExport={() => run(async () => {
              const location = await invoke<string>("export_collection", { json: encodeCollection(collection) });
              setNotice(`Exported to ${location}`);
            })} />
        </div> : <div className={`content-grid ${selected ? "has-details" : ""}`}>
          <div className="main-pane case-pane">
            <div className="pane-heading">
              <h1>{title}</h1>
              <div className="inline-actions">
                {group && <>
                  <Button size="icon" variant="ghost" title="Move group up" aria-label="Move group up"
                    disabled={busy || siblingIndex <= 0} onClick={() => reorder(-1)}><ArrowUp size={16} /></Button>
                  <Button size="icon" variant="ghost" title="Move group down" aria-label="Move group down"
                    disabled={busy || siblingIndex >= siblings.length - 1} onClick={() => reorder(1)}><ArrowDown size={16} /></Button>
                </>}
                {(group || method) && <Button size="icon" variant="ghost" title="Manage selection" aria-label="Manage selection"
                  disabled={busy} onClick={() => openStructure(group ? "group" : "method", true)}><Pencil size={16} /></Button>}
                <Button disabled={busy || !defaultGroup} onClick={() => defaultGroup && openCase(blankCase(defaultGroup), "Add algorithm")}>
                  <Plus size={16} /> Add algorithm
                </Button>
              </div>
            </div>
            <ProgressSummary progress={progressTotal} />
            <div className="filter-bar">
              <label className="search-field"><Search size={16} />
                <input ref={search} type="search" aria-label="Search algorithms" placeholder="Search algorithms…" value={query}
                  onChange={(event) => setQuery(event.target.value)} />
                {!query && <kbd>Ctrl K</kbd>}
              </label>
              <SelectField<Status | ""> label="Filter by learning status" value={status} onChange={setStatus}
                options={[{ value: "", label: "All statuses" }, ...statusOptions]} />
              <SelectField<Sort> label="Sort algorithms" value={sort} onChange={setSort}
                options={(Object.keys(sorts) as Sort[]).map((value) => ({ value, label: sorts[value] }))} />
            </div>
            <div className="case-scroll" aria-label="Algorithm list" role="region" tabIndex={0} ref={caseScroll}>
              {filtered.length > 0 ? <CaseList items={filtered} selected={selected?.id} labels={labels}
                diagramStages={diagramStages} inPll={inPll} crossColor={crossColor} busy={busy}
                onSelect={setSelectedId} onStatus={updateStatus} onFavorite={favorite} /> :
                <div className="empty">
                  <span className="empty-icon">{puzzles.length ? <Folder size={24} /> : <Box size={26} />}</span>
                  <h2>{query || status ? "No matching algorithms" : view.kind === "favorites" ? "No favorites yet" : "No algorithms here yet"}</h2>
                  {!puzzles.length ? <>
                    <p>Add a puzzle to start your collection or try five CFOP cases.</p>
                    <div className="inline-actions">
                      <Button disabled={busy} onClick={() => openStructure("puzzle")}><Plus size={16} /> Add puzzle</Button>
                      <Button variant="outline" disabled={busy} onClick={() => setEditor({ kind: "examples" })}><Layers size={15} /> Try examples</Button>
                    </div>
                  </> : !defaultGroup && !query && !status && view.kind !== "favorites" && <p>
                    {puzzle ? methods.length ? "Add a group to start saving algorithms." : "Add a method, then a group to start saving algorithms."
                      : "Select a puzzle to manage its methods and groups."}
                  </p>}
                </div>}
            </div>
          </div>
          {selected && <CaseDetails key={selected.id} item={selected} path={labels.get(selected.groupId)}
            diagramStage={diagramStages.get(selected.groupId)} inPll={inPll} crossColor={crossColor}
            puzzleType={destinations.find((item) => item.id === selected.groupId)?.puzzleType ?? null} busy={busy}
            close={() => setSelectedId(undefined)} edit={() => openCase(selected, "Edit algorithm")}
            duplicate={() => openCase(cloneCase(selected), "Duplicate algorithm")}
            remove={() => confirmDelete(selected.name, () => db.deleteCase(selected.id), false)}
            status={(value) => updateStatus(selected.id, value)} favorite={() => favorite(selected)}
            prefer={(id) => change(() => db.setPreferred(selected.id, id))} />}
        </div>}
    </main>
    {editor && <Modal busy={busy} close={closeEditor} title={
      editor.kind === "case" ? editor.title : editor.kind === "structure"
        ? `${editor.existing ? "Manage" : "Add"} ${editor.initial.kind}`
        : editor.kind === "delete" ? "Confirm deletion"
          : editor.kind === "import" ? "Import collection" : "Add CFOP examples"
    }>
      {error && <p className="banner error" role="alert">{error}</p>}
      {busy && <p className="muted" role="status">Working…</p>}
      {editor.kind === "case" && <CaseEditor initial={editor.item} destinations={destinations} busy={busy} save={saveCase} close={closeEditor} />}
      {editor.kind === "structure" && <>
        <StructureEditor initial={editor.initial} parents={parents} busy={busy} save={saveStructure} close={closeEditor} />
        {editor.existing && <div className="danger-zone"><Button variant="ghost" disabled={busy} onClick={() => {
          const kind = editor.initial.kind;
          const remove = kind === "puzzle" ? db.deletePuzzle : kind === "method" ? db.deleteMethod : db.deleteGroup;
          confirmDelete(editor.initial.name, async () => {
            await remove(editor.id);
            if (kind === "puzzle") choosePuzzle("");
            else chooseView({ kind: "all" });
          });
        }}><Trash2 size={15} /> Delete {editor.initial.kind}</Button></div>}
      </>}
      {editor.kind === "delete" && <>
        <p>Delete <strong>{editor.name}</strong>? {editor.cascade && "Its groups and algorithm cases will also be deleted."}</p>
        <div className="dialog-actions">
          <Button variant="outline" onClick={closeEditor} disabled={busy}>Cancel</Button>
          <Button variant="destructive" disabled={busy} onClick={() => change(editor.action, closeEditor)}>Delete</Button>
        </div>
      </>}
      {(editor.kind === "import" || editor.kind === "examples") && <>
        <p>{editor.kind === "import"
          ? `Add a separate copy of ${editor.collection.puzzles.length} puzzle(s) and ${editor.collection.cases.length} algorithm case(s)?`
          : "Add a separate 3×3 puzzle with F2L, OLL, and PLL cases?"}</p>
        <div className="dialog-actions">
          <Button variant="outline" onClick={closeEditor} disabled={busy}>Cancel</Button>
          <Button disabled={busy} onClick={() => append(editor.kind === "import" ? editor.collection : examples)}>Add to collection</Button>
        </div>
      </>}
    </Modal>}
  </div>;
}
