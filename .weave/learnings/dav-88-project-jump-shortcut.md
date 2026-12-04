# Learnings — DAV-88 app-wide `T` project shortcut

## Environment
- `docker` is **not installed on this host** (`docker: command not found`). The compose stack is managed by podman;
  use the `podman-host` MCP bridge or `podman exec davai_frontend_1 <cmd>` (frontend, workdir `/app`, repo bind-mounted)
  and `podman exec davai_backend_1 <cmd>` instead of `docker compose exec`.
- Verify bind-mount visibility with `podman exec davai_frontend_1 ls -la src/...` after creating files.
- `npx tsc -b` rewrites `frontend/tsconfig.tsbuildinfo` (tracked) — restore with `git checkout -- frontend/tsconfig.tsbuildinfo`
  so diffs stay clean.

## Codebase
- `T` listener must live in `RootLayout` (authenticated shell), not `ProjectDetailRoute`, to be app-wide.
- Guard order for these shortcuts: modifiers → key → sub-modal route regex → body overflow lock → `preventDefault`.
- `isTypingTarget` must handle non-HTMLElement targets (`window`) without throwing.
- `scrollIntoView` is not implemented in jsdom — always guard with `typeof el.scrollIntoView === 'function'`.

## Verified results
- Task 1: `frontend/src/components/ProjectJumpModal.tsx` created; `tsc -b --force` exit 0.
- Task 3: `frontend/src/utils/keyboard.ts` created; `ProjectDetailRoute.tsx` guard replaced; `App.test.tsx` 34/34 passing.
- Task 2: `frontend/src/components/ProjectJumpModal.test.tsx` — 10/10 passing.
- Task 4: `RootLayout.tsx` app-wide `T` listener (guards identical to `G`) + modal; hooks above the auth early returns; `startTransition(() => navigate(...))`.
- Task 5: `App.test.tsx` extended with second mock project `CEMS` + 3 `t` tests — 37/37 passing. Sensitivity probed by temporary mutations (typing guard, route+scroll guards, listener placement); all reverted.
- Task 6: full suite 6 files / 79 tests green; `npm run build` (`tsc -b && vite build`) exit 0, 1921 modules, 559.78 kB main chunk (pre-existing size advisory only).

## Notes
- `Project` type requires `description`, so test fixtures need it.
- Test C (no stacking) is only sensitive to the route-regex *and* scroll-lock guards together — the work-item modal is both a route modal and scroll-locking.

