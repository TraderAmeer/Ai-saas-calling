# Vocalis AI — Phase 2 Frontend Architecture

Production-grade, responsive, multi-tenant React SaaS frontend built with **Vite**, **Tailwind CSS**, **Redux Toolkit**, **TanStack Query**, and **Axios**.

---

## 1. Architecture Overview

```
client/
├── src/
│   ├── app/
│   │   ├── providers/
│   │   │   ├── AppProvider.jsx        # Composes Redux, TanStack Query, Router
│   │   │   └── AuthProvider.jsx       # Silent session restoration & splash screen
│   │   ├── router/
│   │   │   ├── AppRouter.jsx          # Route declarations with lazy loading
│   │   │   ├── ProtectedRoute.jsx     # Auth and role-gated route wrapper
│   │   │   └── PublicRoute.jsx        # Guest-only route wrapper
│   │   └── store/
│   │       ├── index.js               # Redux store configuration
│   │       └── slices/
│   │           ├── authSlice.js       # In-memory JWT access token & user/org state
│   │           └── uiSlice.js         # Sidebar and command palette state
│   ├── components/
│   │   ├── ui/                        # Design system primitives
│   │   │   ├── Button.jsx             # Accessible button with loading and icon support
│   │   │   ├── Input.jsx              # Input with label, error, and password toggle
│   │   │   ├── Select.jsx             # Accessible select input
│   │   │   ├── Badge.jsx              # Tag, plan, and status badges
│   │   │   ├── Avatar.jsx             # User initial avatars
│   │   │   ├── Card.jsx               # Surface container with Header, Content, Footer
│   │   │   ├── Table.jsx              # Data table family (Table, Thead, Tbody, Tr, Th, Td)
│   │   │   ├── Modal.jsx              # Accessible modal dialog with Escape & backdrop lock
│   │   │   ├── Drawer.jsx             # Slide-out drawer for mobile navigation
│   │   │   ├── Skeleton.jsx           # Pulse loading placeholders
│   │   │   ├── EmptyState.jsx         # Clean empty state with icon & CTA
│   │   │   ├── ErrorState.jsx         # Error alert with retry button
│   │   │   ├── ConfirmDialog.jsx      # Confirmation modal
│   │   │   └── CommandPalette.jsx     # Cmd+K / Ctrl+K quick navigation palette
│   │   ├── layout/
│   │   │   ├── AppLayout.jsx          # SaaS Shell (Sidebar, Header, Breadcrumbs, Content)
│   │   │   ├── AuthLayout.jsx         # Authentication layout with enterprise branding
│   │   │   ├── Sidebar.jsx            # Collapsible desktop & mobile drawer sidebar
│   │   │   ├── Header.jsx             # Workspace header with user profile menu
│   │   │   └── Breadcrumbs.jsx        # Dynamic route breadcrumbs
│   │   └── common/
│   │       ├── RoleBadge.jsx          # Role indicator badge
│   │       └── StatusBadge.jsx        # Active/suspended indicator badge
│   ├── features/
│   │   ├── auth/                      # Login & Register forms, Zod schemas, API methods
│   │   ├── organization/              # Org profile view, name update, plan display
│   │   ├── users/                     # Team member list, search, pagination, invite & edit
│   │   └── dashboard/                 # KPI metrics, recent call preview, quick actions
│   ├── constants/
│   │   ├── navigation.js              # Sidebar menu definitions and icons
│   │   └── permissions.js             # Client-side UX permission rules
│   ├── lib/
│   │   ├── axios.js                   # Centralized Axios with single-flight 401 refresh queue
│   │   └── queryClient.js             # TanStack Query client configuration
│   ├── pages/                         # Route pages (Lazy loaded)
│   ├── styles/                        # Tailwind CSS entrypoint
│   └── tests/                         # Automated Vitest unit & integration test suites
```

---

## 2. Requirements & Installation

- **Node.js**: `v18+` or higher
- **Backend**: Phase 1 Express backend running on `http://localhost:5000`

### Setup
```bash
cd client
npm install
cp .env.example .env
```

---

## 3. Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:5000/api/v1` | Phase 1 Backend REST API Base URL |
| `VITE_APP_NAME`| `Vocalis AI` | Application Name |

---

## 4. Development & Build Commands

```bash
# Start Vite development server on port 3000
npm run dev

# Run Vitest automated test suite
npm test

# Build production bundle
npm run build

# Preview production build
npm run preview
```

---

## 5. Security & Authentication Architecture

1. **In-Memory Access Token Storage**:
   - The short-lived JWT access token is stored **strictly in Redux memory** (`authSlice.js`).
   - It is **never** written to `localStorage`, `sessionStorage`, or `IndexedDB`.
2. **HTTP-Only Refresh Cookie**:
   - Long-lived refresh tokens are stored in secure, HTTP-only browser cookies managed by the Phase 1 backend.
   - The frontend JavaScript runtime cannot read or leak the refresh token.
3. **Single-Flight 401 Refresh Queue (`lib/axios.js`)**:
   - When multiple concurrent requests receive a `401 Unauthorized`, only **one** refresh request is fired to `POST /api/v1/auth/refresh`.
   - All other requests wait in a promise queue.
   - Upon refresh success, the in-memory access token is updated and all queued requests are replayed seamlessly.
   - Upon refresh failure, all queued requests are rejected, Redux auth state is cleared, and the user is redirected to `/login`.
4. **Silent Session Restoration (`AuthProvider.jsx`)**:
   - On page reload, `AuthProvider` calls `POST /api/v1/auth/refresh`.
   - Renders a splash screen while `isInitialized === false` to prevent route flickering or premature redirects.

---

## 6. RBAC & UX Permissions

- **Authoritative Boundary**: The backend enforces security on all tenant mutations.
- **Client Helpers (`constants/permissions.js`)**:
  - `hasPermission(role, 'organization.update')`
  - `hasPermission(role, 'users.create')`
  - `hasPermission(role, 'users.update')`
- **Dynamic Role Filtering**: When creating or editing members, options are dynamically filtered to prevent users from assigning roles equal to or higher than their rank.
- **Self-Modification Protection**: Users cannot modify their own role or suspend their own account in the UI.

---

## 7. Integrated Backend APIs (Phase 1)

- `POST /api/v1/auth/register` (Live)
- `POST /api/v1/auth/login` (Live)
- `POST /api/v1/auth/refresh` (Live)
- `POST /api/v1/auth/logout` (Live)
- `GET /api/v1/auth/me` (Live)
- `GET /api/v1/organizations/me` (Live)
- `PATCH /api/v1/organizations/me` (Live)
- `GET /api/v1/organizations/me/users` (Live)
- `POST /api/v1/organizations/me/users` (Live)
- `GET /api/v1/organizations/me/users/:id` (Live)
- `PATCH /api/v1/organizations/me/users/:id` (Live)

*Note: Future modules (`/app/agents`, `/app/calls`, `/app/contacts`, `/app/leads`, `/app/campaigns`, `/app/knowledge`, `/app/analytics`) display polished placeholder states ready for Phase 3 without fake backend mutations.*
