# URL Shortener

A full-stack URL shortening service with user authentication, custom slugs, and a real-time click tracking dashboard.

## Overview

**URL Shortener** converts long, unwieldy URLs into compact, shareable links. It supports both guest and authenticated usage: guests can generate auto-generated short links, while registered users unlock custom slugs and a personal dashboard showing all their links with live click counts. Each time a short link is visited, the click counter increments on the fly, providing analytics directly in the user dashboard.

The app follows a clean layered architecture (Routes → Controllers → Services → DAO → Models) on the backend, and a modern React 19 + Vite stack with TanStack ecosystem on the frontend. Authentication is implemented securely using JWT tokens stored in HttpOnly, SameSite cookies.

**Target use cases:**
- Share clean links in social media, emails, or presentations
- Track how many times your links are clicked
- Brand your links with memorable custom slugs
- Manage all your shortened URLs in one personal dashboard

---

## Features

### Authentication & Users
- User registration with name, email, and password (min 6 chars)
- User login / logout
- JWT-based authentication via **HttpOnly cookies** (secure, no token stored in JS)
- Auto-login validation on protected routes
- Gravatar default avatar for every user
- Current user endpoint (`/api/auth/me`)

### URL Shortening
- Create short URLs as a **guest** (auto-generated 7-char slug via `nanoid`)
- Create short URLs as an **authenticated user** (auto or **custom slug**)
- Client + server-side URL validation (HTTP/HTTPS only)
- Collision-resistant slug generation (5 retry attempts)
- Conflict detection for duplicate custom slugs (409)
- Short URL redirection with automatic click count increment

### Dashboard & Analytics
- Personal dashboard listing **all user-created URLs**
- **Live click counter** per short link (incremented atomically in DB on each redirect)
- 30-second **auto-refresh** interval (TanStack Query `refetchInterval`)
- Copy-to-clipboard button per link with "Copied!" visual feedback
- Loading spinners and error boundaries
- Empty state when no URLs exist

### UX / UI
- Fully responsive Tailwind CSS v4 layout
- Conditional Navbar: shows Login button (guest) vs Welcome + Dashboard + Logout (authed)
- Auth page with toggle between **Login** and **Register** forms
- Protected `/dashboard` route (auto-redirects to `/auth` if not logged in)
- Visual feedback for: loading, success, validation errors, conflicts

### Backend Quality
- Layered architecture: Routes → Controllers → Services → DAO → Models
- Custom error classes: `AppError`, `NotFoundError`, `ConflictError`, `BadRequestError`, `UnauthorizedError`
- Global error-handling middleware
- Async/await wrapper pattern (`tryCatchWrapper`) for clean error propagation
- Middleware chain: CORS → JSON parsing → Cookie parsing → `attachUser` (soft auth) → Routes → Error handler
- Password hashing with **bcryptjs** (10 salt rounds)
- Mongoose model transform strips `password` and `__v` from JSON responses
- Database indexed on `short_url` for fast redirect lookups

---

## Tech Stack

### Frontend
| Library / Tool | Version | Purpose |
|---|---|---|
| React | ^19.1.0 | UI framework |
| Vite | ^6.3.5 | Build tool + dev server |
| TanStack React Router | ^1.120.3 | File-based declarative routing |
| TanStack React Query | ^5.75.5 | Data fetching, caching, refetching |
| Redux Toolkit | ^2.8.1 | Auth state management |
| React Redux | ^9.2.0 | React bindings for Redux |
| Redux | ^5.0.1 | State container |
| Axios | ^1.9.0 | HTTP client (with interceptors) |
| Tailwind CSS | ^4.1.5 | Utility-first CSS |
| @tailwindcss/vite | ^4.1.5 | Vite integration for Tailwind v4 |
| ESLint | ^9.25.0 | Linting (JS/JSX) |
| @eslint/js | ^9.25.0 | ESLint JS recommended config |
| @types/react | ^19.1.2 | React types (for JS tooling) |
| @vitejs/plugin-react | ^4.4.1 | React + Babel Fast Refresh |

### Backend
| Library / Tool | Version | Purpose |
|---|---|---|
| Node.js (ESM) | - | Runtime |
| Express | ^5.1.0 | Web framework |
| Mongoose | ^8.1.0 | MongoDB ODM |
| jsonwebtoken | ^9.0.2 | JWT signing/verification |
| bcryptjs | ^3.0.2 | Password hashing |
| nanoid | ^5.1.5 | Short URL slug generation |
| cors | ^2.8.5 | CORS policy (credentials-enabled) |
| cookie-parser | ^1.4.7 | Cookie parsing middleware |
| dotenv | ^16.5.0 | `.env` variable loading |
| nodemon | ^3.1.10 | Dev server auto-restart |

### Database
- **MongoDB** with **Mongoose** ODM
- Two collections:
  - `users` — name, email (unique), password (hashed, `select: false`), avatar
  - `shorturls` — full_url, short_url (unique, indexed), clicks (default 0), user (ref → User)

### Authentication
- **JWT (JSON Web Tokens)** — signed with server-side `JWT_SECRET`, 1-hour expiry
- Tokens stored in **HttpOnly, SameSite=Lax** cookies (secure in production)
- Two-level auth middleware:
  - `attachUser` — soft decode; populates `req.user` if token valid (used for guest-vs-user URL creation)
  - `authMiddleware` — strict guard; returns 401 for protected endpoints

### Infrastructure / Services
- None hardcoded (local MongoDB connection). Designed to deploy on:
  - Backend: Render / Railway / Fly.io / Vercel (Node functions)
  - Frontend: Vercel / Netlify / Cloudflare Pages
  - Database: MongoDB Atlas
- Environment-driven via `.env` (see `.env.example`)

---

## Project Architecture

```
                          ┌─────────────────────────┐
                          │   Browser (React 19)    │
                          │  Vite + TanStack Router │
                          │  Redux + React Query    │
                          └───────────┬─────────────┘
                                      │ HTTP (Axios, withCredentials: true)
                                      │ httpOnly JWT Cookie auto-sent
                                      ▼
                          ┌─────────────────────────┐
                          │   Express 5.x Server    │
                          │  ─────────────────────  │
                          │  • CORS / JSON / Cookie │
                          │  • attachUser (soft)    │
                          │  • authMiddleware (hard)│
                          └───────────┬─────────────┘
                                      │ Routes → Controllers → Services → DAO
                                      ▼
                          ┌─────────────────────────┐
                          │   MongoDB (Mongoose)    │
                          │  users  +  shorturls    │
                          └─────────────────────────┘
```

### Flow — Short URL Creation (Authed)
1. User fills the URL (and optional custom slug) on the Dashboard or Home page
2. Axios sends `POST /api/create { url, slug }` **with credentials**
3. Backend `attachUser` middleware decodes the JWT cookie and populates `req.user`
4. `createShortUrl` controller delegates to `createShortUrlWithUser` service
5. Service validates URL, checks custom slug uniqueness or generates a unique nanoid(7)
6. DAO saves the document to MongoDB with the `user` reference
7. Short URL (`APP_URL + shortCode`) returned → Frontend shows "Copy" button

### Flow — Click / Redirect
1. User visits `http://localhost:3000/abc1234`
2. Express matches `GET /:id` → `redirectFromShortUrl` controller
3. `findOneAndUpdate` with `$inc: { clicks: 1 }` (atomic increment + fetch)
4. If found → `res.redirect(full_url)`, else `404 NotFoundError`

### Flow — Login / Session
1. User posts credentials → backend signs JWT, sets cookie via `res.cookie("accessToken", …)`
2. Cookie is HttpOnly → invisible to client JS (XSS-resistant)
3. On subsequent requests, browser auto-sends cookie → `attachUser`/`authMiddleware` use it
4. TanStack Router `beforeLoad` hook (`checkAuth`) validates user before allowing `/dashboard`

---

## Folder Structure

```
URL_SHORTNER-master/
├── BACKEND/
│   ├── src/
│   │   ├── config/
│   │   │   ├── config.js              # Cookie options
│   │   │   └── monogo.config.js       # Mongoose connect
│   │   ├── controller/
│   │   │   ├── auth.controller.js
│   │   │   ├── short_url.controller.js
│   │   │   └── user.controller.js
│   │   ├── dao/
│   │   │   ├── short_url.js           # DB access layer for URLs
│   │   │   └── user.dao.js            # DB access layer for Users
│   │   ├── middleware/
│   │   │   └── auth.middleware.js     # Strict 401 guard
│   │   ├── models/
│   │   │   ├── short_url.model.js     # Schema: full_url, short_url, clicks, user
│   │   │   └── user.model.js          # Schema: name, email, password, avatar (+bcrypt pre-hook)
│   │   ├── routes/
│   │   │   ├── auth.routes.js         # /register /login /logout /me
│   │   │   ├── short_url.route.js     # /api/create
│   │   │   └── user.routes.js         # /api/user/urls
│   │   ├── services/
│   │   │   ├── auth.service.js        # registerUser / loginUser business logic
│   │   │   └── short_url.service.js   # URL validation, slug generation, collision handling
│   │   └── utils/
│   │       ├── attachUser.js          # Soft auth middleware
│   │       ├── errorHandler.js        # AppError class hierarchy + global handler
│   │       ├── helper.js              # signToken, verifyToken, generateNanoId
│   │       └── tryCatchWrapper.js     # Async error forwarding
│   ├── app.js                         # Express entry (routes, middleware, listen)
│   ├── package.json
│   ├── .env.example
│   └── .gitignore
│
├── FRONTEND/
│   ├── src/
│   │   ├── api/
│   │   │   ├── shortUrl.api.js
│   │   │   └── user.api.js
│   │   ├── components/
│   │   │   ├── LoginForm.jsx
│   │   │   ├── NavBar.jsx
│   │   │   ├── RegisterForm.jsx
│   │   │   ├── UrlForm.jsx            # Shorten form + optional custom slug
│   │   │   └── UserUrl.jsx            # URLs table + click counts + copy buttons
│   │   ├── pages/
│   │   │   ├── AuthPage.jsx           # /auth — Login/Register toggle
│   │   │   ├── DashboardPage.jsx      # /dashboard — PROTECTED, UrlForm + UserUrl
│   │   │   └── HomePage.jsx           # / — Public UrlForm
│   │   ├── routing/
│   │   │   ├── auth.route.js
│   │   │   ├── dashboard.js           # beforeLoad: checkAuth (protected)
│   │   │   ├── homepage.js
│   │   │   └── routeTree.js           # rootRoute.addChildren([home, auth, dashboard])
│   │   ├── store/
│   │   │   ├── slice/
│   │   │   │   └── authSlice.js       # login / logout actions
│   │   │   └── store.js               # configureStore({ auth: authReducer })
│   │   ├── utils/
│   │   │   ├── axiosInstance.js       # Axios with interceptors + withCredentials
│   │   │   └── helper.js              # checkAuth (TanStack Router beforeLoad)
│   │   ├── index.css                  # @import "tailwindcss";
│   │   ├── main.jsx                   # Provider, QueryClientProvider, RouterProvider
│   │   └── RootLayout.jsx             # Navbar + <Outlet/>
│   ├── index.html                     # <title>URL Shortener</title>
│   ├── vite.config.js                 # React + Tailwind v4 Vite plugins
│   ├── eslint.config.js
│   ├── package.json
│   ├── .env.example
│   └── .gitignore
│
├── .env.example
├── .gitignore
└── README.md
```

---

## Installation

### Prerequisites
- **Node.js** ≥ 18 (ESM modules used)
- **MongoDB** (local install, or MongoDB Atlas connection string)
- **npm** (or pnpm/yarn — lockfiles are tracked)

### Step-by-Step

```bash
# 1. Clone the repository
git clone https://github.com/YOUR-USERNAME/URL_SHORTNER-master.git
cd URL_SHORTNER-master
```

#### 2. Set up the Backend

```bash
cd BACKEND

# Install dependencies
npm install

# Configure environment variables
copy .env.example .env
#   (or: cp .env.example .env on Mac/Linux)
#   Now edit BACKEND/.env — fill in all required values (see Environment Variables below)

# Start backend (dev — auto-reload via nodemon)
npm run dev

# OR start backend (production)
npm start
# Default: http://localhost:3000
```

#### 3. Set up the Frontend (new terminal)

```bash
cd FRONTEND

# Install dependencies
npm install

# Configure environment variables
copy .env.example .env
#   (Vite reads FRONTEND/.env — set VITE_API_URL=http://localhost:3000)

# Start Vite dev server
npm run dev
# Default: http://localhost:5173
```

#### 4. Verify
1. Open `http://localhost:5173` → Home page loads.
2. Shorten `https://www.google.com` → You get a short URL back.
3. Visit the short URL (via backend, e.g. `http://localhost:3000/abc1234`) → redirects to Google.
4. Click Login → Register → Dashboard loads (with custom-slug input and empty URLs table).
5. Create another URL from Dashboard → it appears in the table with `0 clicks`.
6. Visit the short URL → refresh Dashboard → click count increased by 1.

---

### Available Scripts

**Backend (`BACKEND/package.json`):**
| Script | Command | Purpose |
|---|---|---|
| `npm start` | `node app.js` | Production start |
| `npm run dev` | `nodemon app.js` | Dev start (auto-restart) |
| `npm test` | *(placeholder)* | Not yet implemented |

**Frontend (`FRONTEND/package.json`):**
| Script | Command | Purpose |
|---|---|---|
| `npm run dev` | `vite` | Vite dev server (HMR) |
| `npm run build` | `vite build` | Production build → `dist/` |
| `npm run preview` | `vite preview` | Preview production build locally |
| `npm run lint` | `eslint .` | Run ESLint on all JS/JSX |

---

## Environment Variables

### Backend (`BACKEND/.env`) — **Required**
Copy from [BACKEND/.env.example](file:///c:/Users/DELL/Desktop/URL_SHORTNER-master/BACKEND/.env.example):

| Variable | Example | Description |
|---|---|---|
| `MONGO_URI` | `mongodb://localhost:27017/url-shortner` | MongoDB connection string (local or Atlas) |
| `APP_URL` | `http://localhost:3000/` | Public URL of the backend (for composing short links) |
| `PORT` | `3000` | Backend port |
| `CLIENT_URL` | `http://localhost:5173` | Frontend origin (for CORS allow-list) |
| `JWT_SECRET` | *(long random string)* | Secret for signing JWT tokens (rotate for production!) |

Optional (reserved placeholders in `.env.example`):
- `JWT_EXPIRES_IN`, `JWT_REFRESH_SECRET`, `JWT_REFRESH_EXPIRES_IN`
- OAuth / Supabase / Redis / Cloudinary / AWS keys (not yet consumed, reserved for extension)

### Frontend (`FRONTEND/.env`) — **Required**
Copy from [FRONTEND/.env.example](file:///c:/Users/DELL/Desktop/URL_SHORTNER-master/FRONTEND/.env.example):

| Variable | Example | Description |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3000` | Backend base URL (**must start with `VITE_`** to be exposed to browser) |

> **Security note for Frontend `.env`:** Only put PUBLIC values here. Anything starting with `VITE_` is inlined into the browser bundle and is **visible to everyone**. Never put JWT secrets, private keys, or passwords in `FRONTEND/.env`.

---

## API Endpoints

### Authentication (`/api/auth`)
| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/register` | None | `{ name, email, password }` | `{ user, message }` + sets HttpOnly cookie |
| POST | `/login` | None | `{ email, password }` | `{ user, message }` + sets HttpOnly cookie |
| GET  | `/logout` | None | — | Clears cookie, `{ message }` |
| GET  | `/me` | ✅ Required | — | `{ user }` (401 if invalid/missing token) |

### URL Shortening
| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/api/create` | Guest or Authed | `{ url, slug? }` | `{ shortUrl }` (e.g. `http://localhost:3000/abc1234`) |
| GET  | `/:id` | None | — | **302 redirect** → full URL (and `clicks++` atomically), 404 if missing |

Note: `slug` is only used when the user is authenticated (backend enforces this via `req.user`). Guest calls always get auto-generated slugs.

### User (Protected)
| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/api/user/urls` | ✅ Required | — | `{ message: "success", urls: [...] }` — each URL has `_id`, `full_url`, `short_url`, `clicks`, `user` |

### Error Response Format
All non-2xx responses (via the global `errorHandler`) return:
```json
{ "success": false, "message": "Short URL not found" }
```
Common status codes: `400` (Bad Request / invalid URL), `401` (Unauthorized), `404` (Not Found), `409` (Conflict — slug/email already exists), `500` (Internal).

---

## Screenshots (Places for Your Portfolio Screenshots)

> **Tip:** Replace with real screenshots once the app is running locally and/or deployed.
>
> Suggested captures:
> 1. **Homepage** — URL shortener form with sample output
> 2. **Login / Register** — Auth page
> 3. **Dashboard** — Custom slug field + URLs table with click counts
> 4. **Click-count proof** — Before/after visiting a short link

---

## Deployment Checklist

- [ ] **Frontend:** `npm run build` → deploy `FRONTEND/dist/` to Vercel / Netlify / Cloudflare Pages
- [ ] **Backend:** Deploy `BACKEND/` to Render / Railway / Fly.io (or serverless-friendly host)
- [ ] **Database:** Switch `MONGO_URI` to MongoDB Atlas (whitelist host IP)
- [ ] **Env vars (Backend):** Set `NODE_ENV=production`, strong `JWT_SECRET`, real `APP_URL`, `CLIENT_URL`
- [ ] **Env vars (Frontend):** Set `VITE_API_URL` to deployed backend URL
- [ ] **CORS:** Ensure `CLIENT_URL` in backend matches deployed frontend origin
- [ ] **Cookie secure flag:** `secure: true` (auto-enabled in production per `config.js`)
- [ ] **Git:** Confirm `.env`, `node_modules`, `dist`, `*.log` are **not** in repo (run `git status --ignored`)

---

## License

MIT — include a `LICENSE` file in the project root if publishing publicly.

---

## Acknowledgments

- Tailwind CSS v4, TanStack Router & Query, Redux Toolkit, Vite — frontend foundations
- Express, Mongoose, nanoid, jsonwebtoken, bcryptjs — backend foundations
