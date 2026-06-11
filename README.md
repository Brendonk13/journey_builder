# Journey Builder — Prefill Configuration

A React + TypeScript app for the Avantos take-home. It fetches a form DAG from
the `action-blueprint-graph-get` endpoint, lists the forms, and lets you view
and edit the **prefill mapping** for each form's fields. Prefill sources are
pluggable: adding, removing, or reordering a source is a one-line change to a
registry, with no consumer code edits.

---

## Running locally

### 1. Start the mock server

In a separate terminal:

```bash
git clone https://github.com/mosaic-avantos/frontendchallengeserver
cd frontendchallengeserver
npm install
npm start            # serves the blueprint graph on http://localhost:3000
```

### 2. Start this app

```bash
npm install
cp .env.example .env  # optional — defaults already point at localhost:3000
npm run dev           # http://localhost:5173
```

### Scripts

| Command            | Description                          |
| ------------------ | ------------------------------------ |
| `npm run dev`      | Start the dev server                 |
| `npm run build`    | Type-check and build for production  |
| `npm run preview`  | Preview the production build         |
| `npm run typecheck`| Type-check only                      |
| `npm test`         | Run tests in watch mode              |
| `npm run test:run` | Run tests once (CI)                  |

---

## How it works

Clicking a form opens its **prefill editor**, which lists the form's data
fields. Each field is either:

- **configured** — shows the mapped source (e.g. `Form A.email`) with an `×`
  button to clear it, or
- **empty** — clicking it opens the **prefill modal**.

The modal aggregates options from every registered data source:

1. Fields of forms the selected form **directly depends on** (e.g. Form B for D).
2. Fields of forms it **transitively depends on** (e.g. Form A for D).
3. **Global data** (Action Properties, Client Organization Properties — mocked).

Direct and transitive dependencies are both produced by walking the DAG; the
modal tags each upstream form with a `direct` / `transitive` badge.

---

## Architecture

```
src/
  api/                     Mock server I/O
    types.ts               Response types
    client.ts              fetchActionBlueprintGraph()
    useBlueprintGraph.ts   loading / error / ready state hook
  graph/                   DAG logic (no React, no UI)
    traversal.ts           GraphIndex + getDirectDependencyIds / getAncestorIds
    formLookup.ts          resolve a node -> its form definition
  prefill/                 The prefill domain
    types.ts               PrefillProvider / PrefillOption(Group) / PrefillSource
                           / PrefillResolveContext
    fieldUtils.ts          which fields of a form are configurable
    usePrefillMappings.ts  in-memory store: node -> field -> source
    extensibility.test.tsx the marquee test — proves the extension point works
    providers/
      upstreamFormFields.ts  source #1 & #2 (direct + transitive form fields)
      globalData.ts          source #3 (global properties)
      index.ts               THE REGISTRY (validated)
  components/              Presentational React components
    FormList.tsx           list of forms
    LoadedApp.tsx          orchestration once the graph is loaded
    PrefillEditor.tsx      a form's fields + their mappings
    PrefillField.tsx       one field row (set / empty)
    PrefillModal.tsx       source picker, aggregates all providers
  App.tsx                  loading / error shell only
  mocks/sampleGraph.ts     fixture used by tests
```

### Key design decision: complete provider contract

Every prefill source implements one interface with three responsibilities:

```ts
interface PrefillProvider {
  id: string;
  label: string;

  /** What the user can select (drives the picker UI). */
  getOptionGroups(context: PrefillProviderContext): PrefillOptionGroup[];

  /** How a stored selection should be rendered. Called every render so
      upstream renames propagate without persisted state going stale. */
  getDisplayLabel(optionKey: string, context: PrefillProviderContext): string;

  /** What value to actually use at runtime, given submissions + globals. */
  resolveValue(optionKey: string, context: PrefillResolveContext): unknown;
}
```

The UI never knows what a provider does internally — it iterates the registry
and renders whatever comes back. Selecting an option stores a tiny
`PrefillSource` (`providerId` + opaque `optionKey`) which the same provider
later resolves for display and for runtime values. **Display labels are never
cached** — they are recomputed on render, so renaming an upstream form is
reflected immediately and there is no stale state to invalidate.

All active providers live in one validated registry:

```ts
// src/prefill/providers/index.ts
export const prefillProviders: PrefillProvider[] = createProviderRegistry([
  upstreamFormFieldsProvider,
  globalDataProvider,
]);
```

`createProviderRegistry` throws at import time if two providers share an id —
silent id collisions would route stored mappings to the wrong provider.

---

## Adding a new data source

Suppose you want to add a "Tenant settings" source.

**1. Implement a provider** in `src/prefill/providers/tenantSettings.ts`:

```ts
import type { PrefillProvider } from "../types";

export const tenantSettingsProvider: PrefillProvider = {
  id: "tenant_settings",
  label: "Tenant settings",
  getOptionGroups: () => [
    {
      id: "tenant",
      label: "Tenant Settings",
      options: [
        { key: "tenant:locale",   label: "locale" },
        { key: "tenant:timezone", label: "timezone" },
      ],
    },
  ],
  getDisplayLabel: (key) => `Tenant Settings.${key.split(":")[1]}`,
  resolveValue:    (key, { globals }) => globals[key.split(":")[1]],
};
```

A provider can use the `context` (graph / index / target node / form resolver)
to compute options dynamically — that's exactly how the upstream-form provider
walks the DAG.

**2. Register it** by appending to the array in
`src/prefill/providers/index.ts`:

```ts
export const prefillProviders: PrefillProvider[] = createProviderRegistry([
  upstreamFormFieldsProvider,
  globalDataProvider,
  tenantSettingsProvider, // <-- appears in the modal automatically
]);
```

That's the whole change. No components, hooks, or types need to be touched.
`src/prefill/extensibility.test.tsx` is the executable proof: it defines a
brand-new provider inside the test file and verifies the system behaves
correctly, without editing anything outside that file.

---

## Testing

```bash
npm run test:run
```

Tests cover each layer independently:

- `graph/traversal.test.ts` — direct vs transitive resolution, BFS ordering,
  shared-root de-duplication, and `childrenById` population.
- `prefill/providers.test.ts` — each provider's three methods, plus
  `createProviderRegistry` rejecting duplicate ids.
- `prefill/extensibility.test.tsx` — **the marquee test**: a brand-new
  provider, defined in the test file alone, plugs into the modal without any
  other edits. Direct executable evidence of the "add a source with no
  consumer changes" claim.
- `prefill/usePrefillMappings.test.ts` — set/clear semantics, node isolation.
- `components/PrefillModal.test.tsx` — modal renders provider groups, emits a
  correctly-composed `PrefillSource` on selection, closes on Escape, and
  restores focus on unmount.

---

## Decisions & tradeoffs

- **In-memory mappings.** `usePrefillMappings` is intentionally simple. Its
  public API (`getFieldMap` / `setMapping` / `clearMapping`) is the same shape
  it would have if backed by a server or `localStorage`, so swapping in
  persistence is a single-file change.
- **Display labels are derived, not stored.** Caching the label at selection
  time would mean renaming an upstream form leaves stale text in the UI and
  requires an invalidation pathway. Recomputing on render eliminates a class
  of bugs at the cost of one extra lookup per configured field per render.
- **Provider as single source of truth.** Each provider owns its own option
  encoding, label rendering, and value resolution. The alternative (central
  switch on `providerId`) would push knowledge of every source into every
  consumer — exactly what the registry pattern is meant to prevent.
- **Validated registry, not a plain array.** `createProviderRegistry` throws
  on duplicate ids. A silent collision would corrupt stored mappings (id
  routes resolution), which is unrecoverable post-hoc; failing at import time
  is cheap.
- **`GraphIndex` over ad-hoc traversal.** Computed once per loaded graph and
  threaded through. Future graph features (visualization, downstream
  traversal, validation) get O(1) lookups for free.
- **Minimal modal a11y.** Escape and focus restoration are implemented;
  full focus-trap (Tab cycling) is deliberately out of scope. The brief
  deprioritizes prettiness, and these two cover most keyboard-user benefit.
- **Hand-written CSS, no design system.** Following the brief: this UI
  "doesn't need to be pretty."
