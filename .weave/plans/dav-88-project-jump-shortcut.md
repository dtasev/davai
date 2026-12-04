# DAV-88 App-wide `T` shortcut to jump to a project

## TL;DR
Add an app-wide `T` shortcut that opens a "jump to project" palette listing every project (name + key) with type-ahead filtering, click and Enter navigation, and Escape/arrow-key handling — functionally the project-level twin of the existing `G` work-item quick jump, but registered in `RootLayout` so it works on `/`, `/settings`, and every project route.

## Context

### Verified current state
- **The `G` shortcut is project-scoped, not app-wide.** `frontend/src/routes/ProjectDetailRoute.tsx:106-142` registers a `window` `keydown` listener for `g`/`G`, and it is only mounted when the `projects/:projectKey` route (`frontend/src/routes/router.tsx:36-65`) renders. Its guard order (reuse this exact order for `T`):
  1. modifier guard `ctrl/meta/alt` (`ProjectDetailRoute.tsx:110`),
  2. key check `g`/`G` (`:113`),
  3. typing-target guard — `INPUT`, `TEXTAREA`, `SELECT`, `isContentEditable` (`:116-125`),
  4. project sub-modal route guard — `/^\/projects\/[^/]+\/(items|user-support|sprints|releases|incidents|monitoring-logs)(\/|$)/i` (`:128-129`),
  5. body-scroll-lock guard — `document.body.style.overflow === 'hidden'` (`:132`),
  6. `preventDefault()` then open (`:134-135`).
  Note it does **not** check `shiftKey` (so `G` works with Shift too); keep `T` identical.
- **`QuickJumpModal` is the pattern to mirror**: portal to `document.body` (`frontend/src/components/ProjectDetail/QuickJumpModal.tsx:242-455`), body-scroll lock + 30 ms deferred autofocus with previous-overflow restore (`:103-122`), `selectedIndex` reset when results change (`:206-208`), `scrollIntoView` guarded by `typeof el.scrollIntoView === 'function'` for jsdom (`:211-218`), input keydown for ArrowDown/ArrowUp/Enter/Escape (`:220-240`), testids `quick-jump-modal` / `quick-jump-input` / `quick-jump-results` / `quick-jump-item-${key}` (`:248, :282, :332, :361`).
- **`RootLayout` is the correct host for an app-wide listener**: `frontend/src/routes/RootLayout.tsx:7-9` already pulls `projects`, `loadingAuth`, `userProfile` from `useApp()`; `:11-78` are conditional early returns (auth loading / login screen), `:80-83` derives `projectKey` from `location.pathname` via `/^\/projects\/([^/]+)/` for the Header, and `:85-101` is the authenticated layout that renders `Header`, `TrackingDrawer`, `<Outlet />`.
- **Project list source**: `AppContext` exposes `projects` + `loadingProjects` and fetches `/api/projects` on auth (`frontend/src/context/AppContext.tsx:26-31, 74-89`). No extra fetch is needed for the palette.
- **Route target**: `projects/:projectKey` (`frontend/src/routes/router.tsx:36-39`); the canonical navigation used elsewhere is `navigate(\`/projects/${projectKey}\`)` (`frontend/src/routes/DashboardRoute.tsx:14-16`, `frontend/src/components/Header.tsx:156-162`).
- **`Header.tsx` has no projects dropdown/menu to reuse.** Its menu (`Header.tsx:264-325`) only contains GraphQL/Swagger links, and the only project UI is a breadcrumb for the *current* project (`:147-164`). So there is nothing to mirror there; build a dedicated modal component.
- **G has a visible trigger button**, `data-testid="quick-jump-trigger"` with a `G` `<kbd>` hint (`frontend/src/components/ProjectDetail/ProjectDetailView.tsx:228-242`) — useful precedent for styling the `T` hint inside the new modal footer, but no new trigger button is required by this ticket.
- **Existing test coverage**: `frontend/src/App.test.tsx:1898` — `'opens quick jump modal on shortcut "g", filters by number, and pressing Enter opens item modal'`. It uses `fireEvent.keyDown(window, { key: 'g', code: 'KeyG' })`, proves the in-input suppression via the project page search input (`getByPlaceholderText(/Semantic search...|Search items.../i)`), and asserts navigation by the rendered work-item modal. `renderWithRouter` helper at `:463-478`; `/api/projects` mock at `:405-425` currently returns a **single** project (`DAV`); every unmatched URL falls through to `{ ok: true, json: () => ({}) }` at the end of the `fetch` mock.
- Component-level test precedent: `frontend/src/components/ProjectDetail/QuickJumpModal.test.tsx` (renders the component directly with props, no router).

### Why the listener goes in `RootLayout`, not `ProjectDetailRoute`
`RootLayout` is the single element wrapping every child route (`router.tsx:16-71`), is already auth-gated (`RootLayout.tsx:11-78`), and already owns `projects`. Mounting the listener in `ProjectDetailRoute` (as with `G`) would leave `T` dead on `/`, `/settings`, and `/login`. `Header` is a candidate host but its `t` listener would need the project list passed in; `RootLayout` already has it, so keep data flow flat.

## Scope
- In scope:
  - New `ProjectJumpModal` component: project list (key + name + item count), type-ahead filter over name/key, ArrowUp/ArrowDown/Enter/Escape, click-to-select, backdrop click, empty-state messaging, body-scroll lock, autofocus.
  - App-wide `T`/`t` `window` keydown listener in `RootLayout`, guarded exactly like `G` (modifiers, typing targets, project sub-modal routes, body scroll lock), rendering the modal from the authenticated layout only.
  - Shared keyboard-guard helper so `T` and `G` cannot drift, plus a behaviour-preserving adoption in `ProjectDetailRoute`.
  - Navigation via `useNavigate` to `/projects/${project.key}` (no `location.search` carry-over).
  - Vitest coverage: new component unit test file + app-level integration tests in `App.test.tsx` (shortcut doesn't fire in inputs, fires on `window`, lists all projects, filters, click and Enter navigate, does not stack over an open detail modal, Escape closes).
  - `npm run build` typecheck (`noUnusedLocals`/`noUnusedParameters` are on, `frontend/tsconfig.json`).
- Out of scope:
  - Backend changes of any kind (project list already comes from `/api/projects`).
  - A new visible "Projects" trigger button in the Header, or a shortcuts cheat-sheet UI.
  - Changing `G` behaviour, `QuickJumpModal` behaviour, or the existing `G` test.
  - Any refactor of `Common/Modal.tsx`'s `openModalCount` bookkeeping.
  - Persisting shortcut state, fuzzy scoring, or semantic search for projects.
- Constraints / assumptions:
  1. `T` must **not stack** over another modal. It is suppressed when a project sub-modal route is active or `document.body.style.overflow === 'hidden'` (same signals `G` uses). Consequence: on a project page with an item/sprint/etc. modal open, `T` is a no-op. This matches the ticket's "should probably not stack" hint; flag for confirmation if "replace instead" is preferred.
  2. Switching projects navigates to `/projects/<KEY>` **without** carrying `location.search`, consistent with `DashboardRoute.tsx:14-16`. Kanban filter query params are project-specific and must not leak across projects.
  3. Empty query lists **all** projects in the order supplied by `AppContext` (backend order, same as the dashboard); no client-side re-sorting.
  4. `T` is registered only while authenticated (the `RootLayout` early returns mean the login screen never has the listener).
  5. Command runs go through docker compose per `AGENTS.md`; never `npm`/`pytest` on the host.

## Objectives
- O1: `T` opens a project palette from any authenticated route (`/`, `/settings`, `/projects/:key`, including inside the app-wide drawer state).
- O2: The palette is keyboard-complete and mirrors `QuickJumpModal`'s look, testid naming, and interaction model.
- O3: Selecting a project routes to that project's page via react-router.
- O4: Guard behaviour is provably identical to `G`'s, with tests for in-input suppression, modal-stacking suppression, filtering, click and Enter navigation, and Escape.
- O5: Frontend suite and production build stay green.

## Dependencies and Order
1. Task 1 (modal component) is independent of everything else and establishes the UI/testid contract.
2. Task 2 (component unit tests) depends on Task 1.
3. Task 3 (shared `shouldIgnoreAppShortcut` helper + `ProjectDetailRoute` adoption) depends on nothing but must land before Task 4 so `RootLayout` imports an existing helper.
4. Task 4 (RootLayout wiring) depends on Tasks 1 and 3.
5. Task 5 (app-level tests + mock adjustments) depends on Task 4; the mock must expose a second project before multi-project assertions are possible.
6. Task 6 (verification) runs last, after Tasks 2-5.

## Tasks

- [x] 1. Add the `ProjectJumpModal` component
  - **What**: New app-level project picker modal that lists all projects, supports type-ahead filtering, arrow/Enter/Escape navigation, click selection, empty states, body-scroll lock, and autofocus.
  - **Files**: `frontend/src/components/ProjectJumpModal.tsx` (new).
  - **Depends on**: None.
  - **Implementation outline**:
    1. Export `interface ProjectJumpModalProps { isOpen: boolean; onClose: () => void; projects: Project[]; onSelectProject: (project: Project) => void; currentProjectKey?: string | null }` and import `Project` from `../types` (`frontend/src/types/index.ts:8-15`).
    2. Local state/refs: `search`, `selectedIndex`, `inputRef`, `itemRefs` (`useRef<(HTMLDivElement | null)[]>([])`).
    3. Open effect mirroring `QuickJumpModal.tsx:103-122`: when `isOpen`, save `document.body.style.overflow`, set it to `'hidden'`, reset `search`/`selectedIndex`, focus the input after a 30 ms `setTimeout`, and restore the previous overflow + clear the timer in cleanup. Return `null` when `!isOpen` (`QuickJumpModal.tsx:220`).
    4. Filtering (plain `useMemo`, no scoring): `const q = search.trim().toLowerCase()`, keep projects where `!q || p.name.toLowerCase().includes(q) || p.key.toLowerCase().includes(q)`; preserve input order (assumption 3). Expose the filtered list as `displayProjects`.
    5. Effects: reset `selectedIndex` to 0 when `search` changes or `displayProjects.length` changes (mirror `QuickJumpModal.tsx:206-208`), and scroll the active row into view with the `typeof el.scrollIntoView === 'function'` guard (`QuickJumpModal.tsx:211-218`).
    6. Input `onKeyDown` handles only ArrowDown (clamp to last), ArrowUp (clamp at 0), and Enter (call `onSelectProject(displayProjects[selectedIndex])` then `onClose()`); every branch calls `preventDefault()`. Mirror `QuickJumpModal.tsx:222-240`.
    7. Escape is handled by a separate `window` `keydown` listener registered only while `isOpen` (cleanup removes it), so Escape still works after focus leaves the input; do **not** also handle Escape in the input handler (avoid double `onClose`). Use a ref for `onClose` if the dependency array would otherwise re-register on every render (pattern: `frontend/src/components/Common/Modal.tsx:22-49`).
    8. Render with `createPortal(..., document.body)` an outer `fixed inset-0 z-50` `role="dialog"` `aria-modal="true"` `aria-label="Jump to project"` div with `data-testid="project-jump-modal"`, a clickable backdrop, and a `max-w-lg` panel that calls `e.stopPropagation()` — copy the structure of `QuickJumpModal.tsx:242-266`.
    9. Header row: `Search` icon + autofocused `<input data-testid="project-jump-input">` with placeholder `Search projects by name or key...`, plus a close button `data-testid="project-jump-close"` with `aria-label="Close project jump"`.
    10. Results list `data-testid="project-jump-results"`: rows `data-testid={\`project-jump-item-${project.key}\`}` showing the key as `font-mono text-xs font-bold text-indigo-400`, the name, and `{project.item_count} items`; selected row uses the existing accent classes `bg-indigo-600/20 border-l-2 border-indigo-500 text-white`; `onClick` selects + closes, `onMouseEnter` sets `selectedIndex`, `ref` fills `itemRefs`. If `project.key === currentProjectKey`, append a small `current` pill (`text-[10px] ... bg-emerald-500/10 text-emerald-300 border border-emerald-500/20`).
    11. Empty state inside the list: `data-testid="project-jump-empty"` showing `No projects available yet.` when `projects.length === 0`, otherwise `No projects match "<query>"`.
    12. Footer with `<kbd>` hints for `↑↓` navigate, `↵` open, `esc` close, and a `T` hint — styling copied from `QuickJumpModal.tsx:424-450`.
  - **Pitfalls / non-goals**:
    - Do not reuse `Common/Modal.tsx`: it needs a `title` node and its `openModalCount` bookkeeping is unnecessary here; mirror `QuickJumpModal` instead, which is the closest sibling.
    - Do not fetch projects or read `AppContext` inside this component — it must stay prop-driven so it can be unit-tested without a router or provider.
    - Guard `scrollIntoView`; jsdom does not implement it and unguarded calls throw in tests.
    - Keep `document.body.style.overflow` restore in the effect cleanup or the page stays unscrollable after closing.
    - No fuzzy scoring/ranking, no `Sparkles` semantic mode, no fetching — this is a filter over an in-memory array.
    - `noUnusedLocals`/`noUnusedParameters` are enabled: no leftover imports or unused props.
  - **Acceptance**:
    - Component renders nothing when `isOpen` is `false`.
    - When open, every supplied project appears with its key and name; typing a substring filters on both name and key (case-insensitive).
    - ArrowDown/ArrowUp move the highlight within bounds, Enter invokes `onSelectProject` with the highlighted project and then `onClose`, Escape invokes `onClose`, backdrop click invokes `onClose`, row click selects that row's project.
    - Body `overflow` is `hidden` while open and restored to its previous value after unmount/close.
    - Empty `projects` renders the "No projects available yet." state; a non-matching query renders the "No projects match …" state.

- [x] 2. Unit-test `ProjectJumpModal`
  - **What**: Component-level vitest suite covering rendering, filtering, keyboard selection, click selection, Escape, and empty states — mirroring the shape of `QuickJumpModal.test.tsx`.
  - **Files**: `frontend/src/components/ProjectJumpModal.test.tsx` (new).
  - **Depends on**: Task 1.
  - **Implementation outline**:
    1. Build two `Project` fixtures (e.g. `{ id: 1, key: 'DAV', name: 'Davai Tracker', item_count: 3, statuses: [] }` and `{ id: 2, key: 'CEMS', name: 'CEMS Operations', item_count: 0, statuses: [] }`).
    2. Tests: closed → `queryByTestId('project-jump-modal')` is null; open → both rows present; filter `'cems'` → only `project-jump-item-CEMS`; filter by name substring (`'oper'`); `ArrowDown` then `Enter` → `onSelectProject` called with the second project and `onClose` called; row click → same assertions for the clicked project; `fireEvent.keyDown(window, { key: 'Escape' })` → `onClose` called; empty `projects` → "No projects available yet."; non-matching query → "No projects match".
    3. Assert the scroll behaviour indirectly by not crashing (no `scrollIntoView` stubbing needed thanks to the `typeof` guard) and assert `selectedIndex` re-clamps after filtering by pressing Enter after narrowing the list.
    4. Use `vi.clearAllMocks()` in `beforeEach`, same as `QuickJumpModal.test.tsx:62-64`.
  - **Pitfalls / non-goals**:
    - Do not assert on exact Tailwind class strings except where behaviour is encoded (e.g. the selected-row accent), to keep the test resilient to restyling.
    - Do not wrap in a router: the component takes `onSelectProject`, it does not navigate.
    - Do not use fake timers for the 30 ms autofocus unless a test depends on focus; `waitFor` on the input's presence is enough.
  - **Acceptance**:
    - `docker compose exec frontend npm test -- --run src/components/ProjectJumpModal.test.tsx` passes with at least the nine behaviours above covered.
    - No test touches global `fetch`.

- [x] 3. Extract the shared shortcut guard and adopt it in `ProjectDetailRoute`
  - **What**: Add a single `shouldIgnoreAppShortcut(event)` helper encoding the modifier + typing-target rules, and use it for `G` so `T` cannot drift from `G`'s semantics.
  - **Files**: `frontend/src/utils/keyboard.ts` (new), `frontend/src/routes/ProjectDetailRoute.tsx` (modify lines 106-136 only).
  - **Depends on**: None.
  - **Implementation outline**:
    1. In `keyboard.ts` export `isTypingTarget(target: EventTarget | null): boolean` returning true when the target is an `HTMLElement` whose `tagName` is `INPUT`/`TEXTAREA`/`SELECT` or whose `isContentEditable` is true (copy `ProjectDetailRoute.tsx:116-125` verbatim in behaviour, including `SELECT`).
    2. Export `shouldIgnoreAppShortcut(event: KeyboardEvent): boolean` = `event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)`. Do **not** include `shiftKey` — `G`/`T` are allowed with Shift today (`ProjectDetailRoute.tsx:109-113` only rejects ctrl/meta/alt).
    3. In `ProjectDetailRoute.tsx`, import the helper and replace the duplicated modifier + typing blocks (`:109-125`) with `if (shouldIgnoreAppShortcut(e)) return`, keeping the key check, sub-modal route guard, body-scroll guard, `preventDefault`, and the listener registration/cleanup exactly as-is.
    4. Keep the comment on `ProjectDetailRoute.tsx:106` accurate (it describes the `g` shortcut only).
  - **Pitfalls / non-goals**:
    - Behaviour-preserving only: the `G` test at `App.test.tsx:1898` must pass unchanged. Pay attention to the guard order — the key check still comes after the modifier check, and the modal-route/scroll-lock guards stay after it.
    - Do not move the `G` listener to `RootLayout` in this ticket; that is a separate, larger behaviour change (it would make `G` work outside project pages).
    - Leave `Header.tsx` and `Common/Modal.tsx` keydown handlers alone — they have different responsibilities (dropdown close, Escape only).
    - `event.target` is `Window` for `fireEvent.keyDown(window, …)`; `isTypingTarget` must return `false` for non-`HTMLElement` targets rather than throwing.
  - **Acceptance**:
    - `frontend/src/utils/keyboard.ts` exports both helpers with no React dependency.
    - `ProjectDetailRoute.tsx` no longer duplicates the modifier/typing checks and still exports `ProjectDetailOutletContext` unchanged.
    - `docker compose exec frontend npm test -- --run src/App.test.tsx -t 'shortcut "g"'` passes.

- [x] 4. Wire the app-wide `T` listener and modal into `RootLayout`
  - **What**: Register a `window` keydown listener for `T`/`t` in the authenticated app shell, guarded like `G`, and render `ProjectJumpModal` from `RootLayout`, navigating via `useNavigate`.
  - **Files**: `frontend/src/routes/RootLayout.tsx` (modify).
  - **Depends on**: Tasks 1 and 3.
  - **Implementation outline**:
    1. Update imports: add `useState`, `useEffect`, `startTransition` from `react`; add `useNavigate` to the `react-router-dom` import (`RootLayout.tsx:1`); import `ProjectJumpModal` from `../components/ProjectJumpModal`, `shouldIgnoreAppShortcut` from `../utils/keyboard`, and `Project` from `../types`.
    2. **Above** the `if (loadingAuth)` early return (`RootLayout.tsx:11`) add `const navigate = useNavigate()`, `const [isProjectJumpOpen, setIsProjectJumpOpen] = useState(false)`, and the listener effect. Hooks must all be declared before the conditional returns or React's hook order breaks.
    3. Inside the effect, return early when `loadingAuth || !userProfile` (the early-return render path must never arm the shortcut). Handler order: `if (shouldIgnoreAppShortcut(e)) return` → `if (e.key !== 't' && e.key !== 'T') return` → sub-modal route regex `/^\/projects\/[^/]+\/(items|user-support|sprints|releases|incidents|monitoring-logs)(\/|$)/i` → `if (document.body.style.overflow === 'hidden') return` → `e.preventDefault(); setIsProjectJumpOpen(true)`.
    4. Re-register the listener on pathname changes: dependency array `[location.pathname, loadingAuth, userProfile]`, `window.addEventListener('keydown', …)` with matching removal in cleanup (`RootLayout.tsx:138-141` pattern).
    5. After the early returns, define `const handleSelectProject = (project: Project) => { setIsProjectJumpOpen(false); startTransition(() => navigate(\`/projects/${project.key}\`)) }` — no `location.search` (assumption 2), matching `ProjectDetailRoute.tsx:144-149`.
    6. Render `<ProjectJumpModal isOpen={isProjectJumpOpen} onClose={() => setIsProjectJumpOpen(false)} projects={projects} currentProjectKey={projectKey} onSelectProject={handleSelectProject} />` inside the authenticated root `div` (`RootLayout.tsx:85-100`), after `<main>`; `projectKey` from `:81-82` is already in scope there. The component portals to `document.body`, so DOM position does not affect stacking.
    7. Leave `Header` props, the `selectedProject` lookup (`:83`), and the `TrackingDrawer` untouched.
  - **Pitfalls / non-goals**:
    - The `projectKey` variable is declared at `:81-83`, i.e. **after** the early returns — do not reference it inside the effect; derive any path guard from `location.pathname` directly.
    - Do not render the modal before the auth gate; it must not exist on the login screen.
    - Do not add `e.stopPropagation()`/capture listeners; the other app-level shortcuts (`Header.tsx:64-77`, `Common/Modal.tsx:32-46`) are bubble-phase `window`/`document` listeners and must keep working.
    - Do not call `navigate` outside `startTransition` — the `G` handler uses it, and route transitions here replace a potentially heavy project page.
    - No new Header button, no telemetry, no analytics.
  - **Acceptance**:
    - Pressing `t` or `T` on `/`, `/settings`, and `/projects/DAV` opens `project-jump-modal`; pressing it on `/projects/DAV/items/DAV-1`, or after opening any detail modal (body scroll locked), does nothing.
    - Pressing `t` while focus is in a text input/textarea/contenteditable/select does nothing.
    - Pressing `Ctrl/Meta/Alt + t` does nothing.
    - Selecting a project navigates to `/projects/<KEY>` and closes the modal.
    - No listener is registered on the login screen or while auth is loading.

- [x] 5. App-level integration tests for the `T` shortcut
  - **What**: Extend `App.test.tsx` with a second mock project and shortcut tests proving app-wide behaviour, input suppression, filtering, click/Enter navigation, Escape, and no stacking over an open detail modal.
  - **Files**: `frontend/src/App.test.tsx` (modify).
  - **Depends on**: Task 4.
  - **Implementation outline**:
    1. In the `beforeEach` `fetch` mock, extend the `/api/projects` array (`App.test.tsx:405-425`) with a second project, e.g. `{ id: 2, key: 'CEMS', name: 'CEMS Operations', description: 'Copernicus emergency monitoring', item_count: 0, statuses: [ /* same three statuses */ ] }`.
    2. Immediately **before** the `if (urlStr.includes('/api/projects'))` branch (`:405`), add a non-DAV project sub-resource branch so the new project page renders empty lists instead of receiving the project array: `if (/\/api\/projects\/[^/]+\/(sprints|releases|user-support|incidents|monitoring-logs)/.test(urlStr) && !urlStr.includes('/api/projects/DAV/')) return Promise.resolve({ ok: true, json: () => Promise.resolve([]) })`. Optionally also return `[]` for `urlStr.includes('project_key=CEMS')` so `/api/work-items?project_key=CEMS` is an explicit empty array rather than the `{}` fallback.
    3. Test A — *opens from a non-project route, lists every project, Escape closes, click navigates*: `const { router } = await renderWithRouter(['/settings'])`; `fireEvent.keyDown(window, { key: 't', code: 'KeyT' })`; `await waitFor(() => expect(screen.getByTestId('project-jump-modal')).toBeInTheDocument())`; expect both `project-jump-item-DAV` and `project-jump-item-CEMS`; `fireEvent.keyDown(window, { key: 'Escape' })` and assert the modal is gone; press `t` again, then `await act(async () => { fireEvent.click(screen.getByTestId('project-jump-item-DAV')) })`; `await waitFor(() => expect(router.state.location.pathname).toBe('/projects/DAV'))` and assert the modal is gone.
    4. Test B — *guarded inside inputs, filtered Enter navigates to a different project*: `const router = createMemoryRouter(routes, { initialEntries: ['/projects/DAV'] })`, `render(<App router={router} />)`, `await waitFor(() => expect(screen.getByTestId('work-item-DAV-1')).toBeInTheDocument())`; focus the project search input (`getByPlaceholderText(/Semantic search...|Search items.../i)`) and `fireEvent.keyDown(searchInput, { key: 't', code: 'KeyT' })` → no `project-jump-modal`; `fireEvent.blur(searchInput)`; `fireEvent.keyDown(window, { key: 't', code: 'KeyT' })` → modal opens; `fireEvent.change(screen.getByTestId('project-jump-input'), { target: { value: 'cems' } })` → only `project-jump-item-CEMS`; `fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' })`; assert modal closes and `router.state.location.pathname === '/projects/CEMS'`.
    5. Test C — *does not stack over an open detail modal*: from `/projects/DAV`, click `work-item-DAV-1`, `await waitFor(() => expect(screen.getByTestId('work-item-detail-modal')).toBeInTheDocument())`, then `fireEvent.keyDown(window, { key: 't', code: 'KeyT' })` and assert `screen.queryByTestId('project-jump-modal')` is null.
    6. Place the new tests next to the existing `G` test (`:1898`) and keep their names descriptive (`opens project jump modal on shortcut "t"...`), matching the file's existing style.
  - **Pitfalls / non-goals**:
    - Adding a second project changes the dashboard mock for **every** test in the file; re-run the whole file and fix only genuine count-based assertions. Current dashboard tests (`:516-530`) use `getByTestId('project-card-DAV')` / `getByText('Davai Tracker')`, not counts.
    - Do not assert on rendering of the CEMS project page beyond `router.state.location.pathname`; the page is intentionally data-starved in this mock.
    - `fireEvent.keyDown(window, …)` must target `window` (the listener is on `window`), not `document` or the body.
    - Tests share one `fetch` mock defined per `beforeEach`; do not mutate `globalThis.fetch` inside an individual test.
    - Do not weaken existing `G` assertions or rename existing testids.
  - **Acceptance**:
    - `docker compose exec frontend npm test -- --run src/App.test.tsx` passes, including the three new tests and the pre-existing `G` test.
    - The new tests fail if the `T` listener is moved back into `ProjectDetailRoute` (Test A runs from `/settings`).
    - The new tests fail if the typing-target guard or the scroll-lock/sub-modal guard is removed (Tests B and C).

- [x] 6. Full verification
  - **What**: Run the whole frontend suite and the production build, confirming nothing regressed and the typecheck (`tsc -b`, `noUnusedLocals`) is clean.
  - **Depends on**: Tasks 1-5.
  - **Implementation outline**:
    1. Ensure services are up: `docker compose up -d` from the repo root.
    2. Run the targeted suites first (fast feedback), then the full suite, then the build.
    3. If the build fails on `TS6133`/type errors, fix imports and prop types in the new/changed files only.
  - **Pitfalls / non-goals**:
    - `vitest` does not run `tsc`; a green test run does not imply a green build (explicitly called out in `AGENTS.md`).
    - Never run `npm`/`pytest` on the host.
  - **Acceptance**:
    - `docker compose exec frontend npm test -- --run src/components/ProjectJumpModal.test.tsx` passes.
    - `docker compose exec frontend npm test -- --run src/App.test.tsx` passes.
    - `docker compose exec frontend npm test -- --run` passes with no new failures.
    - `docker compose exec frontend npm run build` completes successfully (`tsc -b && vite build`).

## Verification
Run from the repo root, with the compose stack up (`docker compose up -d`):

```bash
docker compose exec frontend npm test -- --run src/components/ProjectJumpModal.test.tsx
docker compose exec frontend npm test -- --run src/App.test.tsx
docker compose exec frontend npm test -- --run
docker compose exec frontend npm run build
```

Expected:
- The component suite reports all `ProjectJumpModal` cases passing.
- `App.test.tsx` passes, including `opens quick jump modal on shortcut "g"...` (proves the Task 3 refactor preserved `G`) and the new `t` tests (proves the listener is app-wide, input-guarded, filterable, and navigation-correct).
- The full `npm test -- --run` run shows no new failures versus the pre-change baseline.
- `npm run build` exits 0 after `tsc -b && vite build`.

Manual smoke check (optional, local nginx at `http://127.0.0.1:6477`): on `/` press `T` → palette lists projects → type `dav` → Enter lands on `/projects/DAV`; on `/projects/DAV` press `T`, pick another project → URL changes; type `T` inside the kanban search box → nothing happens; open a work item then press `T` → nothing happens.
