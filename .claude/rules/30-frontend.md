---
paths:
  - "client/**"
---

# Frontend (React client) — quote as `F3`

### F1 Folder routes with a `_lib/api` pair
Pages are TanStack Router file routes: `client/src/routes/<route>/index.tsx`
(the dashboard is `routes/index.tsx`). A route's data access lives beside it in
`_lib/api/api.ts` + `_lib/api/hook.ts` (`_lib` is ignored by the router via
`routeFileIgnorePattern`). Gate routes: `/welcome`, `/setup` (login only), `/login`,
`/unlock`, `/onboarding` (first AWS account); `__root.tsx` redirects by status state. API pairs and zustand stores live in the `_lib` of
the route that uses them; when several routes or the root layout share them,
they go in the root `routes/_lib/` (`api/<area>/`, `stores/`). `src/lib/` holds
only infrastructure (`api-client.ts`, `api-error.ts`, `sse.ts`, `use-toast.ts`,
`utils.ts`, types and helpers), never route data. Only `Route` is exported from
a route file.

### F2 `api.ts`: axios through `api.client()`, one try per function
`src/lib/api-client.ts` exports one `api` object whose `client` property creates
the axios instance (`baseURL: "/api"`, `withCredentials`, a 401 interceptor that
refreshes the status store). Layout: imports, then types/constants, then the API
functions. Every exported function is
`try { const response = await api.client().x(...); return response.data; } catch (error) { throw toApiError(error, "Could not …"); }`.
No shared `call()` wrapper, no `fetch` — except the SSE streams, which go
through `streamSse()` in `src/lib/sse.ts` and are still exported from an
`api.ts`. Never hard-code a host or port (`T7`).

### F3 `hook.ts`: one TanStack hook per API function
`useQuery({ queryKey, queryFn })` / `useMutation({ mutationFn, onSuccess, onError })`
written out per hook — no factories, never two API calls chosen inside one hook.
Mutation hooks own their toasts: `const { successToast, errorToast } = useToast();`
and `onError: (error) => { errorToast(error, "Could not …"); }`. Invalidate with
`const queryClient = useQueryClient();` and one
`queryClient.invalidateQueries({ queryKey: ["x"] })` call per key. Navigation
after a mutation goes in the hook's `onSuccess`.

### F4 Components call hooks, not APIs
Destructure: `const { mutate: save, isPending: isSaving } = useSaveX();`. Use
`mutate`, never `mutateAsync`; per-call follow-ups go in `mutate(input, { onSuccess })`.
Buttons get `loading={isPending}`.

### F5 Shared state in zustand stores
`<route>/_lib/stores/*-store.ts` (`useStatusStore`, `useChatStore` in `routes/_lib/stores/`); no React
context providers. Read slices with selectors; call actions as plain statements.

### F6 Forms through `useAppForm`
`src/components/form/app-form.ts` (TanStack Form `createFormHook`) with the
field components (`TextField`, `PasswordField`, `NumberField`, `SelectField`,
`TextareaField`, `CheckboxField`) and `form.SubmitButton`. Add a field component
there when one is missing; no hand-rolled `<input>` state in pages.

### F7 Permissions decide what renders
Service visibility from `visibleServices(map)`, every create / edit / delete
button from `buttonState(map, service, level)`: `show`, `warn` (⚠ prefix and a
warning in the modal), `hide`. Never show a button for a `denied` level.

### F8 AWS changes always show the plan first
A dashboard change goes form → `usePrepareAction` → `PlanCard` → approve stream
(`ActionModal`); the chat renders `plan` events with the same `PlanCard`. New
page actions are a `FormSpec` in `src/lib/forms.ts` (`SERVICE_SPECS`), not a new
modal or API call.

### F9 UI: shadcn primitives, composed through `components/common`
`src/components/ui/` holds the shadcn/ui primitives (added with
`pnpm dlx shadcn@latest add <name>`; don't hand-edit beyond imports). Pages
use the prop-driven wrappers in `src/components/common/` — `AppCard` (title,
description, action, children), `AppAlert` (tone, title), `PageHeader` (title,
showBack, actions), `LevelBadge` — and `src/components/data-table.tsx` for
every table. Add a prop to a common component rather than composing `Card*` /
`Alert*` parts in a page. No raw `<button>` / `<table>`, one component per file.
Use theme tokens (`bg-background`, `text-muted-foreground`, `text-destructive`,
`text-success`, `text-warning`, `bg-primary`), never raw colours.

### F10 Code shape
No explanatory comments (tool directives like `biome-ignore` only). No `void`
operator. Named arrow functions use a block body and `return` only when they
hand back a value; one-expression inline callbacks stay concise. Repeated
buttons/actions are a named `const` array above the `return`. Blank line between
hooks/state, derived values, handlers, and `return`. Secrets typed into forms
are reset after submit; never stored in `localStorage` or logged.
