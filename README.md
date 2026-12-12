# Cuber

Cuber is a desktop trainer for organizing and practicing twisty puzzle algorithms. The app keeps the collection in a local SQLite database. Its puzzle engine and interface assets ship with the application.

## Development

Install Node.js 24 or newer, pnpm 11.9, stable Rust 1.94 or newer, and the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/). A network connection is required to fetch uncached build dependencies. Python 3.13 runs the optional SQLite integration tests.

On Windows, install the Visual Studio C++ Build Tools, a Windows SDK, and Microsoft Edge WebView2. On Debian or Ubuntu, install the native build dependencies with:

```sh
sudo apt-get update
sudo apt-get install build-essential libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev patchelf
```

From the project directory:

```sh
pnpm install
pnpm typecheck
pnpm test
pnpm test:db
pnpm tauri dev
```

Use the Tauri window for development because collection operations call the native SQLite plugin. Ctrl+K focuses search.

## Packaging

```powershell
# Windows
pnpm tauri build --bundles nsis
```

```sh
# Linux
pnpm tauri build --bundles deb,appimage
```

The installer packages are written beneath `src-tauri/target/release/bundle`. The Windows installer embeds Microsoft’s offline WebView2 installer. The Linux DEB uses system WebKitGTK. The workflow builds both platforms and attaches the packages to its run.

## Collection and playback

Open **Courses → CFOP** to practice the standard 41 F2L, 57 OLL, and 21 PLL cases. The first visit to a stage saves a course in your collection. Reopening it continues your saved progress. The built-in catalog works offline.

The F2L, OLL, and PLL lists show recognition diagrams generated from each preferred algorithm's starting state. F2L highlights the target pair, OLL highlights the top color opposite the selected cross, and PLL arrows show where pieces move. The detail diagram follows the selected algorithm variant. Set the preferred bottom cross color under **Settings → Visualization**; white is the default and the choice is saved locally.

The course uses the move sequences and case reference from [CubeGuide F2L](https://cubeguide.app/learn/algorithms/), [CubeGuide OLL](https://cubeguide.app/learn/oll/), and [CubeGuide PLL](https://cubeguide.app/learn/pll/). Selected alternate move sequences come from [CubeHelpers](https://cubehelpers.com/en/cfop-algorithms). F2L numbers follow CubeGuide. The variants were checked against the preferred case state with cubing.js, allowing a final U-layer adjustment for PLL.

Add a puzzle, then add a method and a group before creating an algorithm. Choose a cubing.js puzzle type to enable move validation and visualization, or choose **Custom puzzle** for text-only notation. The puzzle type selector reads the installed cubing.js puzzle registry. The library provides cubes from 2×2 through 7×7 and 40×40, plus puzzles including Megaminx, Pyraminx, Skewb, Square-1, Clock, and others. The player selects the visualization format available for each puzzle.

Use the group editor’s **Parent** selector to move a subtree within the same puzzle, including across that puzzle’s methods. Use the up and down actions to reorder siblings. Use the algorithm editor’s **Group** selector to move a case, including across puzzles. Cases moved to a supported puzzle are validated against the new puzzle’s moves.

The player starts from the inverse state by default so the stored algorithm returns the puzzle to solved. Change **Start state** to practice from solved or from the case’s setup sequence. Click an expanded move token to seek to its start. Drag the puzzle to rotate its camera.

Completion is `(learned + mastered) / total`. Learned and mastered are displayed as distinct counts. Method and group totals include nested cases. Each case contributes once, regardless of its variants.

Use **Settings → Add examples** to add the optional CFOP sample. **Export JSON** saves a versioned backup to Downloads. **Import JSON** validates the backup and appends a copy with fresh IDs, preserving the hierarchy, variants, dates, and learning statuses. Cuber writes `cuber.db` in the Tauri SQL plugin's application configuration directory. Theme, font size, preferred cross color, and the selected puzzle persist in the local webview profile.

## Layout

- `src/features` contains UI and logic for each feature.
- `src/database` contains parameterized SQLite queries.
- `src-tauri/migrations` contains versioned migrations registered with the SQL plugin.
- `tests` covers database integrity and atomic writes. TypeScript tests live beside the feature code.

Multi-row writes use single SQLite statements or triggers on one pooled connection. The group table uses an adjacency list with database constraints, cycle checks, and iterative traversal in the UI. The SQL plugin’s SQLite driver enables foreign keys on connection open and the trainer checks enforcement at load.

