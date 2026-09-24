---
trigger: always_on
---

# Architecture Rules

Always-on rules for this React + TypeScript frontend. Follow them for every code change.
Full guide with recipes and file templates: @../../docs/CODE_PATTERNS.md
Read the full guide before creating a new feature, page, form, or shared component.

## Stack (do not change without asking)

- React + TypeScript + Vite
- `react-router` v7: import from `react-router`; `RouterProvider` from `react-router/dom`. Never `react-router-dom`.
- `@tanstack/react-query` for all server state
- `zustand` for client state only
- `axios` via the shared instance in `src/lib/axios.ts` only
- Tailwind CSS v4 via `@tailwindcss/vite`. No `tailwind.config.js`, no `postcss.config.js`.
- shadcn/ui in `src/components/ui/`
- `react-hook-form` + `zod` for forms
- Do not install new packages without asking the user first.

## Folder map

```
src/
├── app/            router.tsx (all routes), queryClient.ts
├── pages/          1 file = 1 route, folders mirror the URL
├── features/<x>/
│   ├── api/        <x>Api.ts, <x>Keys.ts, use<X>.ts (useQuery/useMutation)
│   ├── hooks/      feature logic (flows, filters, permissions)
│   ├── components/ feature UI
│   ├── store/      (optional) feature-only zustand store
│   ├── schemas.ts  (optional) zod schemas
│   ├── types.ts
│   ├── constants.ts (optional)
│   └── index.ts    public API of the feature
├── components/
│   ├── ui/         shadcn only
│   ├── layout/     Navbar, Sidebar, page shell
│   └── common/     custom components shared by 2+ features
├── stores/         app-wide zustand stores
├── hooks/          shared utility hooks, no business logic
├── lib/            axios.ts, utils.ts (cn)
├── utils/          pure functions
├── constants/      app-wide constants
└── types/          types shared by 2+ features
```

## Where does it go?

| Adding | Location |
|---|---|
| New screen with a URL | `pages/<area>/<Name>Page.tsx` + register in `app/router.tsx` |
| Backend endpoint call | method in `features/<x>/api/<x>Api.ts` |
| Query key | `features/<x>/api/<x>Keys.ts` |
| `useQuery` / `useMutation` | `features/<x>/api/use<X>.ts` |
| Logic combining mutation + toast + navigate + store | `features/<x>/hooks/` |
| Business rule, permission check | `features/<x>/hooks/` |
| Filter/pagination state | URL via `useSearchParams`, wrapped in `features/<x>/hooks/` |
| Component for one feature | `features/<x>/components/` |
| Form | component in `features/<x>/components/`, schema in `features/<x>/schemas.ts` |
| Basic UI primitive | `npx shadcn@latest add <name>` |
| Custom component used by 2+ features | `components/common/` |
| Type/constant for one feature | `features/<x>/types.ts` / `constants.ts` |
| Type/constant for 2+ features | `types/` / `constants/` |
| App-wide client state | `stores/` |
| Route guard | `features/auth/components/`, wrap routes in `router.tsx` |
| Env variable | `.env`, `.env.example`, and type in `src/vite-env.d.ts` |
| Colors, fonts, radius | CSS variables in `src/index.css` |

Decision order: knows a backend URL → `api/`. Is a screen for a URL → `pages/`. Belongs to one feature → `features/<x>/`. Otherwise → shared folder.

## Layer responsibilities

- `api/<x>Api.ts`: plain HTTP functions returning `r.data`. No React, no hooks, no toasts.
- `api/use<X>.ts`: `useQuery`/`useMutation` only. Every mutation invalidates related keys in `onSuccess`. No `navigate`, no toasts, no store access.
- `hooks/`: combines queries/mutations with router, toasts, stores, forms, and business rules.
- `components/`: renders UI. Every data-fetching component handles loading, error, empty, and data states.
- `pages/`: reads URL params, sets layout, composes feature components. Must not call `useQuery` or axios. Keep under ~50 lines. Never create `pages/<x>/components/`.
- `components/ui/`: shadcn files. Styling and new `cva` variants are allowed. No business logic; wrap instead.

## Dependency rules

```
pages → features/<x>/components → hooks → api → lib/axios
all layers → components/ui, components/common, hooks/, stores/, utils/, constants/, types/
```

- Import other features only through their `index.ts`: `@/features/events`, never `@/features/events/components/EventCard`.
- Feature dependencies are one-way. Never create an import cycle between features. Move shared parts to `types/` or `components/common/`.
- Shared folders (`components/common`, `hooks`, `utils`, `lib`) never import from `features/`.
- Lower layers never import from higher layers (`api/` never imports `hooks/` or `components/`).
- Cross-invalidation exception: a mutation in feature A may invalidate feature B's keys, imported via `@/features/B`, only if B does not import A.

## Child entities

- Pages follow the URL: `/budget-plans/:planId/events/:eventId` → `pages/budget-plans/PlanEventDetailPage.tsx`.
- Features: if the child is used on screens outside the parent, give it its own feature (`features/events/`). If it only exists inside the parent, keep it in the parent's feature. When unsure, keep it merged.

## State rules

- Server data lives in TanStack Query only. Never copy query data into zustand.
- One component → `useState`. One feature → `features/<x>/store/`. Whole app → `stores/`.
- State that must survive reloads or be shareable (filters, page, tab) → URL.

## Query keys

Hierarchical, defined once per feature, never written inline:

```ts
export const eventKeys = {
  all: ['events'] as const,
  lists: () => [...eventKeys.all, 'list'] as const,
  list: (f?: EventFilters) => [...eventKeys.lists(), f] as const,
  details: () => [...eventKeys.all, 'detail'] as const,
  detail: (id: string) => [...eventKeys.details(), id] as const,
};
```

## TypeScript

- `verbatimModuleSyntax` is on: type-only imports must use `import type { ... }`.
- `.tsx` only when the file contains JSX; otherwise `.ts`.
- Form types come from `z.infer<typeof schema>`; never duplicate them as interfaces.
- Do not use `any`. Do not disable TypeScript options or ESLint rules to silence errors.
- Use the `@/` alias for imports outside the current feature; relative imports within a feature.

## Naming

| Kind | Convention | Example |
|---|---|---|
| Feature / page folder | kebab-case, plural | `budget-plans` |
| Component | PascalCase `.tsx`, named export | `EventCard.tsx` |
| Page | PascalCase + `Page`, default export | `EventDetailPage.tsx` |
| Hook | `use` + camelCase | `useEventFilters.ts` |
| API object / keys | `<x>Api`, `<x>Keys` | `eventsApi`, `eventKeys` |
| Store | `use<Name>Store` | `useAuthStore.ts` |
| Type | PascalCase, no `I` prefix | `EventFilters` |
| Zod schema | camelCase + `Schema` | `eventFormSchema` |
| Constant | UPPER_SNAKE_CASE | `EVENT_STATUS` |
| Env var | `VITE_` + UPPER_SNAKE_CASE | `VITE_API_URL` |

Only pages use default exports.

## Routing

- All routes live in `app/router.tsx`, lazy-loaded via the `page()` helper.
- Routes requiring login go inside the `ProtectedRoute` children.
- Declare static segments before dynamic ones (`products/new` before `products/:id`).

## Never

- Call axios or `fetch` from a component or page.
- Fetch with `useEffect` + `useState`.
- Put `navigate` or toasts inside `api/`.
- Put business logic in `components/ui/`.
- Put a single-feature component in `components/common/`.
- Deep-import into another feature.
- Create `tailwind.config.js`, `postcss.config.js`, or use `react-router-dom`.

## After every change

1. Run `npm run typecheck` and `npm run lint`; fix all errors in the code you touched.
2. Run `npm run format`.
3. If an error is in `src/components/ui/`, report it to the user instead of editing blindly.
4. Summarize which files were created or changed and why they belong in those folders.