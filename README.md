# ProfileForge

**ProfileForge** is a visual GitHub Profile README studio with a modular design system, 14+ customizable README templates, **ASCII Studio 2.0** (Image-to-ASCII, Interactive Canvas Editor, ANSI Art Studio, Banner Generator, Animation Studio, and 217+ curated ASCII pieces), Shields.io badge & widget builders, live GitHub Markdown preview, and direct GitHub publishing.

Live app: https://imposter-zx.github.io/ProfileForge/

---

## Design System Architecture

- **CSS Custom Properties ([app/globals.css](app/globals.css)):** Centralized dark (`[data-theme="dark"]`, default) and light (`[data-theme="light"]`) tokens covering surface elevation, typography contrast, borders, accents, shadows, radii, and motion preferences (`prefers-reduced-motion`).
- **TypeScript Design Tokens ([lib/design-system/tokens.ts](lib/design-system/tokens.ts)):** Mirrors the CSS token palette, typography scale, spacing scale, border radii, and elevation tokens.
- **Reusable UI Primitives ([components/ui/](components/ui/)):** `Button`, `Card`, `Input`, `Select`, `Tabs`, `Modal`, `Badge`, `Spinner`, and `GitHubIcon` with consistent hover, focus-visible, active, disabled, and loading states across both themes.

---

## Template & Preset Architecture

### 1. Scalable Template Registry (`lib/readme/templates.ts`)
- `STARTER_TEMPLATES` defines **14 distinct templates** across 7 discovery categories (`Developer Profiles`, `Cybersecurity`, `AI & Data`, `Creative & Design`, `Minimal`, `Gaming`, `Open Source`):
  1. Minimal Developer
  2. Modern Developer
  3. Cyberpunk Developer
  4. Mr. Robot
  5. AI Engineer
  6. Full Stack Developer
  7. Cybersecurity Specialist
  8. Open Source Developer
  9. Terminal Style
  10. Clean Portfolio
  11. Animated Profile
  12. Gaming Developer
  13. Data Scientist
  14. Creative Designer
- Each `StarterTemplate` includes `id`, `name`, `tagline`, `description`, `badge`, `category`, `discoveryCategory`, `previewAsciiSlug`, optional `themeConfig`, `supportedCustomizations`, and `createSections(profile)`.
- `getTemplateMetadata(template)` normalizes theme defaults, discovery category, and supported customization options without requiring boilerplate in every entry.

### 2. Adding a New Template
1. Append a new `StarterTemplate` entry to `STARTER_TEMPLATES` in `lib/readme/templates.ts`.
2. Provide a unique `id`, `discoveryCategory`, `previewAsciiSlug`, `themeConfig` (or map a default preset), and `createSections(profile)` returning valid `ReadmeSection[]`.
3. Run `npm test` — the template test suite automatically validates every entry in `STARTER_TEMPLATES` for non-empty Markdown compilation and zero export validation errors.

### 3. Reusable Theme Presets & GitHub-Safe Customization (`lib/readme/template-presets.ts`)
- `TEMPLATE_PRESETS` provides **7 reusable presets**:
  - `midnight-cyber` (Midnight Cyber)
  - `matrix-green` (Matrix Green)
  - `crimson-terminal` (Crimson Terminal)
  - `monochrome` (Monochrome)
  - `neon-purple` (Neon Purple)
  - `minimal-gray` (Minimal Gray)
  - `ocean-blue` (Ocean Blue)
- `applyThemeToSections(sections, overrides)` immutably updates Capsule Render headers, ASCII banners, Shields.io badge styles/colors, and GitHub Stats/Streak/Trophy/Activity Graph widget themes while keeping 100% of generated output compatible with GitHub Markdown.
- Users can preview Desktop, Mobile, and Raw Markdown views in `TemplatePreviewModal`, apply presets inside Studio (`TemplatePresetBar`), undo/redo any change, and restore automatic `templateBackup` snapshots.

---

## Phase 6 — GitHub Integration & Decoupled Backend Architecture

Because GitHub Pages hosts a static export (`output: "export"`), privileged OAuth token exchange and GitHub publishing operations run on the Next.js API backend (`app/api/**`), which can be deployed separately (e.g., Vercel, Railway, Render, or Node server) and connected via `NEXT_PUBLIC_API_BASE_URL`.

### Environment Variables (`.env.example`)
- **Frontend (GitHub Pages / Static):**
  - `NEXT_PUBLIC_API_BASE_URL`: Base URL of your deployed backend service (leave empty for local full-stack `next dev` / `next start`).
- **Backend (Server-Only — never expose to browser):**
  - `SESSION_SECRET`: 32+ character secret for AES-256-GCM cookie encryption & HMAC OAuth state signing (required in production).
  - `GITHUB_CLIENT_ID` & `GITHUB_CLIENT_SECRET`: GitHub OAuth App or GitHub App credentials.
  - `GITHUB_CALLBACK_URL`: Full callback URL (e.g. `https://api.example.com/api/auth/github/callback`).
  - `FRONTEND_ORIGIN`: Allowed frontend origin for post-OAuth redirects (e.g. `https://imposter-zx.github.io/ProfileForge`).
  - `GITHUB_READ_TOKEN` *(optional)*: Server-only read token for higher GraphQL/REST rate limits on public profile scans.

### Key Endpoints & Modules
- **GitHub Hub (`/github`):** Profile Scanner (`ProfileScannerDashboard` + `lib/github/profile-insights.ts`), Repository Insights (`RepositoryInsightsPanel` + `/api/github/repos`), and Account Connection (`GitHubConnectCard`).
- **Safe Publishing (`PublishModal` + `ReadmeDiffPreview`):** Supports `{username}/{username}` and other owned repositories with repository permission checks, line-by-line `README.md` diff preview, explicit confirmation, Direct Commit, Pull Request, and ZIP export modes.

---

## Phase 7 — Project Management Architecture

- **Data Model (`lib/projects/model.ts`):** `ProfileProject` (stable unique ID, name, description, `projectType`, `status`: `draft | active | archived`, `isFavorite`, normalized `tags`, `templateId`, `presetId`, `sections`, timestamps) and `ProjectVersion` snapshots.
- **Persistence & Migration (`lib/store.ts`):** `STORAGE_SCHEMA_VERSION = 5` backed by Zustand `persist` + `createSafeStorage()`. Existing v1–v4 single-project workspaces automatically migrate into `projects[]` without losing sections, custom templates, theme preferences, or Personal ASCII Creations.
- **Autosave & Stale-Save Protection:** `StudioLayout` debounces edits (800ms) with `expectedProjectId` guards, surfaces `Saved` / `Saving...` / `Unsaved` / `Save failed` states, warns on `beforeunload` when dirty, and keeps autosave separate from version history.
- **Version History (`ProjectHistoryModal`):** Stores up to `15` snapshots per project (`MAX_VERSIONS_PER_PROJECT = 15`), supports live Markdown preview & line-by-line diff comparison, and creates an automatic recovery checkpoint before restoring any older version.
- **Import / Export:** Exports portable `.profileforge.json` bundles (zero tokens/secrets) and validates/migrates Phase 7 bundles plus legacy v1/v2 exports with conflict resolution (`Import as Copy` or `Replace Existing`) and a 2 MB size cap.

---

## Development & Testing

```bash
# Install dependencies
npm install

# Run local dev server
npm run dev

# TypeScript check, ESLint, unit tests, and production build
npx tsc --noEmit
npm run lint
npm test
npm run build

# GitHub Pages static export validation
GITHUB_PAGES=true npm run build
```
