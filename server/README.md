# Multi-Tenant SaaS AI Voice Calling Platform - Phase 1 Backend

Production-grade, scalable, secure, and maintainable Node.js/Express/MongoDB backend foundation for a multi-tenant AI Voice Calling SaaS platform.

---

## 1. Architecture Overview

```
server/
├── src/
│   ├── config/
│   │   ├── db.js                      # Mongoose connection with pooling & event listeners
│   │   └── env.js                     # Zod-validated environment configuration
│   ├── controllers/
│   │   ├── auth.controller.js         # Register, Login, Refresh, Logout, Profile
│   │   ├── organization.controller.js # Organization profile management
│   │   └── user.controller.js         # User CRUD, role management, status toggle
│   ├── middleware/
│   │   ├── auth.middleware.js         # JWT verification, active user/org status check
│   │   ├── error.middleware.js        # Global error handler with custom AppError mapping
│   │   ├── rateLimit.middleware.js    # General API & strict Auth rate limiters
│   │   ├── role.middleware.js         # RBAC middleware with privilege hierarchy
│   │   └── validate.middleware.js     # Zod request validation middleware
│   ├── models/
│   │   ├── Organization.js            # Organization schema & unique slug indexes
│   │   ├── User.js                    # User schema, compound unique (orgId + email) index
│   │   └── Session.js                 # Session & Refresh Token tracking with TTL index
│   ├── routes/
│   │   ├── index.js                   # Unified /api/v1 router
│   │   ├── auth.routes.js             # /api/v1/auth routes
│   │   ├── organization.routes.js     # /api/v1/organizations routes
│   │   └── health.routes.js           # /health/live and /health/ready probes
│   ├── services/
│   │   ├── auth.service.js            # Auth business logic, token rotation, replay defense
│   │   ├── organization.service.js    # Org service with collision-safe slug generation
│   │   └── user.service.js            # User service with last-owner protection & RBAC guards
│   ├── validators/
│   │   ├── auth.validator.js          # Zod schemas for auth
│   │   ├── organization.validator.js  # Zod schemas for org
│   │   └── user.validator.js          # Zod schemas for user management
│   ├── utils/
│   │   ├── AppError.js                # Operational error class
│   │   ├── asyncHandler.js            # Controller async error handler
│   │   ├── response.js                # Standard API response helpers
│   │   ├── tokens.js                  # JWT access token & SHA-256 refresh token hashing
│   │   ├── slugify.js                 # Collision-resistant slugifier
│   │   └── logger.js                  # Structured JSON logger with secret redaction
│   ├── app.js                         # Express application setup
│   └── server.js                      # HTTP server & graceful shutdown handler
├── tests/
│   ├── setup.js                       # Mongo Memory Server test environment
│   ├── health.test.js                 # Health liveness & readiness tests
│   ├── auth.test.js                   # Authentication & token rotation tests
│   ├── rbac.test.js                   # RBAC & anti-escalation tests
│   └── tenant-isolation.test.js      # Cross-tenant data isolation tests
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## 2. Requirements

- **Node.js**: `v18.0.0` or higher (tested with `v24.x`)
- **MongoDB**: `v6.0` or higher (or MongoDB Atlas)
- **Package Manager**: `npm`

---

## 3. Installation & Setup

1. Navigate to the `server/` directory:
   ```bash
   cd server
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   ```

---

## 4. Environment Variables

All variables are validated at startup with **Zod** in `src/config/env.js`:

| Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | `enum` | `development` | Environment mode (`development`, `production`, `test`) |
| `PORT` | `number` | `5000` | HTTP port |
| `MONGODB_URI` | `string` | `mongodb://localhost:27017/ai-saas-platform` | MongoDB connection string |
| `JWT_ACCESS_SECRET` | `string` | - | Secret key for signing access tokens (min 32 chars) |
| `JWT_REFRESH_SECRET` | `string` | - | Secret key for signing refresh tokens (min 32 chars) |
| `JWT_ACCESS_EXPIRATION`| `string` | `15m` | Access token lifespan |
| `JWT_REFRESH_EXPIRATION_DAYS` | `number` | `7` | Refresh token lifespan in days |
| `CORS_ORIGIN` | `string` | `http://localhost:3000` | Allowed CORS origins (comma-separated for multiple) |
| `BCRYPT_SALT_ROUNDS` | `number` | `12` | Cost factor for password hashing |
| `COOKIE_SAME_SITE` | `enum` | `lax` | SameSite cookie policy (`lax`, `strict`, `none`) |

---

## 5. Starting MongoDB Locally

### Using Local Service
```bash
# macOS (Homebrew)
brew services start mongodb-community@7.0

# Linux (systemd)
sudo systemctl start mongod

# Windows (Command Prompt)
net start MongoDB
```

### Using Docker
```bash
docker run -d -p 27017:27017 --name mongodb mongo:7
```

---

## 6. Running the Server

### Development Mode (with hot reloading via nodemon)
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

---

## 7. Running Automated Tests

The test suite runs with **Jest**, **Supertest**, and **mongodb-memory-server** (no external database required):

```bash
npm test
```

---

## 8. API Endpoints

### Health Probes
- `GET /health/live`: Process liveness probe (200 OK)
- `GET /health/ready`: MongoDB connectivity readiness probe (200 OK or 503 Service Unavailable)
- `GET /health`: Aggregate health check

### Authentication (`/api/v1/auth`)
| Method | Endpoint | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register new organization & owner user |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user, return access token & set refresh cookie |
| `POST` | `/api/v1/auth/refresh` | Cookie/Body | Rotate refresh token and issue new access token |
| `POST` | `/api/v1/auth/logout` | Cookie/Token | Revoke refresh session and clear cookie |
| `GET` | `/api/v1/auth/me` | Bearer Token | Get current user profile and tenant details |

### Organization & Users (`/api/v1/organizations`)
| Method | Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/organizations/me` | All authenticated | Get current tenant organization details |
| `PATCH` | `/api/v1/organizations/me` | `owner`, `admin` | Update organization name |
| `POST` | `/api/v1/organizations/me/users` | `owner`, `admin` | Create new organization user |
| `GET` | `/api/v1/organizations/me/users` | `owner`, `admin`, `manager` | Paginated listing of tenant users |
| `GET` | `/api/v1/organizations/me/users/:id` | `owner`, `admin`, `manager`, self | Get details of a tenant user |
| `PATCH` | `/api/v1/organizations/me/users/:id` | `owner`, `admin` | Update user name, role, or status |

---

## 9. Authentication & Token Architecture

### Dual-Token Architecture
1. **Access Token**: Short-lived (15 minutes). Carries minimal claims:
   ```json
   {
     "sub": "64f1a2...",
     "organizationId": "64f1b3...",
     "role": "owner",
     "type": "access",
     "jti": "5a9d..."
   }
   ```
2. **Refresh Token**: Long-lived (7 days), delivered in an **HTTP-only, Secure, SameSite** cookie.
3. **Session Hashing**: Plaintext refresh tokens are **never** stored in MongoDB. The database stores a SHA-256 cryptographic hash in a dedicated `Session` collection.
4. **Token Rotation & Replay Attack Defense**:
   - Every refresh operation rotates the token: the old session is marked `revokedAt = new Date()`, and a fresh refresh token is issued.
   - If an attacker attempts to replay an already-revoked refresh token, the system detects token reuse, immediately invalidates **all** active sessions for that user, and returns `401 INVALID_REFRESH_TOKEN`.
5. **Session Expiration Cleanup**: The `Session` collection includes a MongoDB TTL index on `expiresAt`, automatically garbage-collecting stale sessions without background cron jobs.

---

## 10. Multi-Tenancy & Data Isolation

### Zero-Trust Tenancy
- Client-supplied `organizationId` in request bodies, query params, or route params is **strictly ignored**.
- All tenant operations derive `organizationId` from `req.auth.organizationId` (verified from the authenticated JWT token).
- Cross-tenant queries automatically return `404 NOT_FOUND` rather than `403 FORBIDDEN` to prevent leaking whether an entity exists in another tenant.
- MongoDB compound unique index `{ organizationId: 1, email: 1 }` guarantees that user emails are unique per organization.

---

## 11. RBAC & Privilege Safeguards

### Role Hierarchy Matrix
```
owner (Rank 5) > admin (Rank 4) > manager (Rank 3) > agent (Rank 2) > viewer (Rank 1)
```

1. **Anti-Escalation Safeguards**:
   - Users cannot create or assign roles higher than or equal to their own rank (e.g. `admin` cannot create `admin` or `owner`).
   - Only `owner` can assign `admin` or transfer ownership.
2. **Self-Modification Restrictions**:
   - Users cannot modify their own `role`, `organizationId`, or `status`.
3. **Last Owner Protection**:
   - An organization must always maintain at least **one active owner**.
   - Any attempt to demote, suspend, or delete the last remaining active owner is blocked with a `400 LAST_OWNER_PROTECTION` error.

---

## 12. Security & Graceful Shutdown

- **Helmet**: Secures HTTP response headers.
- **CORS**: Environment-configured origin validation preventing unauthorized cross-origin requests.
- **Rate Limiting**:
  - General API: 100 requests per 15 minutes.
  - Sensitive Auth (`/login`, `/register`): 10 requests per 15 minutes.
- **Input Sanitization & Validation**: Strict Zod schemas on body, params, and queries.
- **Structured Logging**: Automatic redaction of sensitive credentials, tokens, cookies, and secrets.
- **Graceful Shutdown**: Traps `SIGTERM`, `SIGINT`, `uncaughtException`, and `unhandledRejection`, cleanly completing pending requests before closing MongoDB connections.
