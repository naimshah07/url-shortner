# FRONTEND — URL Shortener

This folder contains the React 19 + Vite frontend for the **URL Shortener** full-stack app.

## Getting Started

👉 **For full installation, architecture, API docs, and environment variable setup:**
see the project root **[README.md](../README.md)**.

## Quick Local Run

```bash
cd FRONTEND
npm install
cp .env.example .env        # then set VITE_API_URL=http://localhost:3000
npm run dev                 # http://localhost:5173
```

## Stack (in this folder)
- React 19 + Vite 6
- TanStack React Router + React Query
- Redux Toolkit (auth state)
- Tailwind CSS v4 (via `@tailwindcss/vite` plugin)
- Axios (with interceptors + `withCredentials: true`)

## Entry Points
- `src/main.jsx` — Redux `Provider` → `QueryClientProvider` → `RouterProvider`
- `src/RootLayout.jsx` — Navbar + `<Outlet/>`
- `src/routing/routeTree.js` — Route tree: `/` (Home) · `/auth` (Login/Register) · `/dashboard` (Protected)
