# Block-the-Builder 2.0 (React frontend)

AI-powered Minecraft structure platform: describe a build, review/edit the specification, watch the
generation pipeline, download the `.schem`. Evolved from the 1.0 site (dirt backgrounds, furnace, chest,
inventory, Steve, pixel buttons and the original gallery are all kept).

## Run
```bash
npm install
cp .env.example .env     # .env.example: real backend mode. The shipped .env: mock mode.
npm run dev              # http://localhost:5173
npm run build            # production build
```
Copy your 1.0 assets into `public/` (dirt.jpg, steve.png, chest.png, title-logo.png, furnace-burning.gif,
crafting-table.png, enchanted-book.gif, bookshelf.png, brewing-stand.png, football/pyramid/pt/mansion .png,
step1-4.png, the .mp3 sounds, and `schematics/*.schem`). Missing assets fall back gracefully.

## Backend architecture
React -> **Express only** -> chat service -> geometry service -> structure service -> cloud storage.
The frontend never calls Python or any microservice. All HTTP goes through `src/services/api.js`
(one axios instance, base URL from `VITE_API_BASE_URL`). Paths live in `src/config/endpoints.js`
and are **placeholders** (each overridable via `VITE_EP_*`). Response normalisation is isolated in
`src/services/*` (see the "Expected (PLACEHOLDER) contract" comment atop each file).

## Mock mode (`VITE_USE_MOCK_DATA=true`)
For visual development only. Everything from the mock layer is labelled in the UI ("Sample data",
"Mock reply", "Dev mock session"). **Generation is never simulated**: starting it in mock mode shows a
"backend not connected" error and no stage is marked completed. Sample projects have no file, so
downloading them reports that honestly. Set `VITE_USE_MOCK_DATA=false` to call Express.

## Routes
Public: `/` landing · `/gallery` · `/guide` · `/mods` · `/login` · `/register` · `/forgot-password`
Protected (app shell + sidebar): `/dashboard` · `/workspace/new` (New Build) · `/workspace[/:id]` (AI Chat) ·
`/projects` · `/projects/:id` · `/settings`.  1.0 URLs (`/help`, `/sources`, `/craft`) redirect.

## Structure
```
src/
  config/      env.js, endpoints.js (placeholders), siteConfig.js
  services/    api.js (axios), authService, chatService, projectService, generationService, galleryService, tokenStore
  mocks/       mockStore.js (sample data, clearly flagged)
  context/     AuthContext, PreferencesContext, ToastContext
  hooks/       useWorkspace, useGenerationJob (polling), useAsync, useForm, useProjectActions, useHoverSound
  layouts/     AppLayout (sidebar + mobile drawer), PublicLayout, AuthShell, RouteGuards
  components/  ui/ (Button, Field, Modal, StatusBadge, PixelThumb…), workspace/, projects/, + 1.0 pieces (Furnace, InventoryOverlay…)
  pages/       Home, Login, Register, ForgotPassword, Dashboard, Workspace, Projects, ProjectDetail, Gallery, Settings, Help, Sources
```

## Awaiting backend integration
Auth (login/register/me/logout/forgot/change-password/profile) · conversations list/get/delete · send message /
regenerate · save specification · generation start + job status polling · projects list/get/delete/download/regenerate ·
community gallery · preferences sync. Download uses the backend-provided `downloadUrl`/file reference, or the
download endpoint as a blob. Auth token is kept in localStorage as a placeholder; prefer an httpOnly cookie or
signed download URLs in production.
