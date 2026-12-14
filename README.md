# Sanitation Management — Admin Portal

A web back-office for the administrators of the Sanitation Management system. It talks to the Spring Boot
backend (`/api/v1/...`) and covers the admin side of a service request's life.

## Run it

Requires Node 20+ and the backend running.

```bash
npm install
cp .env.example .env     # set VITE_API_URL if the backend is not on http://localhost:8080
npm run dev              # http://localhost:5173
```

Port **5173** is fixed on purpose: it is one of the origins the backend's CORS configuration allows. If you
serve the portal from another address, add it to `corsConfigurationSource()` in `SecurityConfig`.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Type-check and produce a production build in `dist/` |
| `npm test` | Unit and flow tests (the backend is mocked) |
| `npm run typecheck` | TypeScript check only |

## What an administrator can do

1. **Sign in** with an administrator account. The session lives in `sessionStorage`, so closing the tab signs you out,
   and the portal signs you out the moment the token expires.
2. **Dashboard**: request counts per status and the newest requests waiting for a decision.
3. **Service requests**: browse by status (the backend requires a status filter), open any request.
4. **Work a request through its life**:

   | Status | What the administrator does | Result |
   |---|---|---|
   | Pending | Send a quotation, or reject with a reason | Awaiting customer / Rejected |
   | Awaiting customer | Edit or withdraw the quotation (until the customer answers) | stays, or back to Pending |
   | Scheduled (set when the customer accepts) | Start work | In progress |
   | In progress | Mark as completed | Completed (customer is notified and can pay) |
   | Completed / Rejected | Read-only; payment and review are shown | |

5. **Administrators**: create another administrator account.

The portal only offers the step that is valid for the request's current status; the backend enforces the same rules.

## Project layout

```
src/
  api/        client.ts (fetch wrapper, errors, paging) · endpoints.ts (one function per backend call)
              types.ts (shapes of the backend's JSON) · hooks.ts (data fetching with TanStack Query)
  auth/       AuthContext.tsx (login, logout, expiry) · RequireAuth.tsx (route guard)
  components/ Layout.tsx · ui.tsx (badge, modal, confirm dialog, pagination, states)
  pages/      Login · Dashboard · Requests · RequestDetail · Administrators · NotFound
  lib/        format.ts (labels, dates, money, amount validation)
  test/       tests
```

## Backend endpoints used

`POST /auth/admin/login` · `GET /service-request/customer-request?status=` · `GET|PATCH /service-request/customer-request/{id}`
· `POST|PUT /quotations` · `DELETE /quotations/{id}` · `POST /admin/administrators`

## Backend changes this portal relies on (already applied in `management_1.zip`)

- Admin request detail now includes `quotation` (id, amount, notes, status), `paid` and `review`.
  Without the quotation id an administrator cannot edit or withdraw a quotation.
- Admin request list rows now include `customerName` and `createdAt`; the customer is fetched in the same query.

## Known limits

- The backend has no endpoint to list customers, payments or reviews, or for statistics, so the portal has none of those
  pages. The dashboard counts come from one small query per status.
- "Rejected by the customer" is inferred from the quotation's status (the admin response does not carry `rejectedBy`).
- The access token is kept in `sessionStorage`, which any script on the page can read. Keep the portal free of
  third-party scripts and serve it over HTTPS in production.
