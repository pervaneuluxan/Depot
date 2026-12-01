# Depot Furniture Store

A furniture shop with a React 19 frontend (Vite, React Router 7) and an
Express 5 + SQLite REST API.

```
├── index.html, src/        frontend (React)
│   ├── pages/              one component per route
│   ├── components/         header, footer, product card, shared pieces
│   ├── admin/              admin panel at /admin (loaded only when opened)
│   ├── context/            language, cart (reducer), saved pieces, toasts
│   ├── styles/             global.css (design tokens), layout.css, pages.css
│   └── utils/Models.js     every API call the frontend makes
├── shared/formRules.js     contact and checkout rules, used by both the site and the API
├── public/fonts/           Bricolage Grotesque (served locally) and its licence
├── public/assets/images/   product and editorial photos (webp/ holds generated copies)
├── src/generated/images.json  sizes of each photo and its WebP copies (made by npm run images)
└── server/                 backend (Express + SQLite)
    ├── src/app.js          app setup: middleware and routers
    ├── src/routes/         HTTP endpoints
    ├── src/services/       queries, pricing and order logic
    ├── src/db/             schema, starter content, reset script
    └── test/               API tests
```

## Getting started

Requires Node.js 20.19 or newer; `.node-version` pins Node 22 for fnm and
nvm-style tools.

```bash
npm install
```

```bash
npm run dev
```

`npm install` also installs the server's dependencies. `npm run dev` starts the
API on http://localhost:4000 and the site on http://localhost:3000. Vite
forwards `/api` requests to the API, so no CORS setup is needed in development.

The first API start creates `server/data/store.db` with starter content. To
throw away local changes (orders, messages, stock) and start again:

```bash
npm run seed --prefix server
```

If you switch Node.js versions, the API's SQLite driver (a native module) has
to be rebuilt. `npm run dev`, `npm start` and `npm test` check this first and
rebuild it when needed.

## Admin panel

Open http://localhost:3000/admin and sign in. In development the password is
`admin`, accepted only from the same computer; set `ADMIN_PASSWORD` to change it. In production (`NODE_ENV=production`)
the panel stays off until `ADMIN_PASSWORD` is set.

- **Overview**: new orders, unread messages and pieces running low.
- **Products**: add, edit and delete pieces, upload photos, set stock and
  sales. A piece that is in past orders can't be deleted; set its stock to 0.
- **Orders**: everything placed at checkout. Move an order from new to
  confirmed, shipped and completed. Cancelling puts the pieces back in stock.
- **Messages**: offers and questions from the Visit page. Mark them read,
  reply by email, archive or delete.
- **Pages**: the titles and text of the About, Shop, Journal, Gallery and
  Visit pages.

Uploaded photos are saved in `server/data/uploads` and served at `/uploads`.

## Images

Photos are served as WebP in the width each layout needs (480, 960 or 1600px),
with the JPEG or PNG as a fallback. After adding or replacing a photo in
`public/assets/images`, run:

```bash
npm run images
```

It caps the photo at 1600px, recompresses it (keeping the original if that is
already smaller), writes the WebP copies to `public/assets/images/webp/`, and
updates `src/generated/images.json`. Photos it has already handled are skipped,
so it is safe to run again. Commit the results.

Photos uploaded in the admin panel go through the same steps on the server:
they are turned upright, stripped of camera and location data, capped at
1600px, and saved with WebP copies.

## Loading the main image fast

Each page's largest image (what Lighthouse calls the LCP element) loads with
`fetchpriority="high"` and never lazily:

- The home page's hero photo is preloaded from the HTML itself, so it starts
  downloading before any script runs. Its address is in `src/utils/lcp.js`;
  update it if the first hero slide changes.
- On every other page the image depends on data, so the page's code and API
  requests start as soon as the app starts (`src/utils/prefetch.js`) instead of
  one after another.
- The first row of shop and gallery photos loads straight away; the rest load
  as you scroll.

**Hosting:** `npm run build` writes `dist/index.html` (the home page, with the
hero preload) and `dist/app.html` (every other page, without it). Serve
`index.html` at `/` and `app.html` as the fallback for all other paths, for
example `try_files $uri /app.html;` in nginx or `/* /app.html 200` in a Netlify
`_redirects` file. If every path gets `index.html` instead, the site still
works, but other pages download the hero photo they don't show.

## Layout stability

Pages don't move while they load:

- The main area always fills the screen, so the footer never flashes up under
  the header.
- Pages that open with text from the API (Shop, Journal, Gallery, About,
  Visit) show a placeholder until that text is in, then appear complete.
- The font is served from `public/fonts` (no Google Fonts request) and preloaded.
- Fallback fonts are sized to match Bricolage Grotesque, so text keeps its
  line breaks when the web font arrives.
- Images carry their width and height, so their space is kept before they load.

To see the site as a visitor on a slow connection would, slow down the API in
development:

```bash
API_DELAY_MS=1500 npm run dev
```

## Form validation

Contact and checkout rules live in `shared/formRules.js`, which both the site
and the API import, so the two always agree. Deploy the `shared/` folder with
`server/`. Fields are checked when you leave them, re-checked as you type once
they show an error, and all together on submit, with a summary that links to
each problem. The admin product and page forms check the same limits as the
API before saving (`src/admin/validate.js`).

## Security and caching

- The API sends `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` and a
  strict CSP on every response, and HSTS when `NODE_ENV=production`.
- The built site carries a Content Security Policy in `index.html`. Frame
  protection can't be set from HTML, so when hosting the site also send
  `Content-Security-Policy: frame-ancestors 'none'` from the web server.
- The contact form allows 5 messages and checkout 20 orders per address in ten
  minutes; admin sign-in locks for 15 minutes after 10 wrong passwords.
- Public content (`/posts`, `/pages`, `/menus`, `/categories`,
  `/translations`) may be cached for a minute; cart lookups, single posts,
  forms and admin requests are never cached. Edits made in the admin panel can
  take up to a minute to appear for visitors who already have the page open.
- `npm run preview` serves the production build on port 4173 with the API
  proxied, to check the build before deploying.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API and site together, with reload on change |
| `npm run build` | Production build of the site into `dist/` |
| `npm run server` | API only, without reload |
| `npm run images` | Optimise new or changed photos and make their WebP copies |
| `npm test` | Frontend tests (Vitest) and API tests (`node:test`) |

## Configuration

| Variable | Where | Default |
| --- | --- | --- |
| `VITE_API_URL` | `.env` (frontend, build time) | `/api` |
| `VITE_SITE_URL` | `.env` (frontend, build time): public address, used for the link-preview image | `http://localhost:3000` |
| `API_PORT` (or `PORT`) | API, and the Vite proxy in development | `4000` |
| `DB_PATH` | API | `server/data/store.db` |
| `CORS_ORIGINS` | API, comma-separated | `http://localhost:3000` |
| `ADMIN_PASSWORD` | API | `admin` in development, unset (panel off) in production |
| `ADMIN_SECRET` | API, signs admin sessions | derived from the password in development, random in production |
| `UPLOADS_DIR` | API | `server/data/uploads` |
| `TRUST_PROXY` | API: set to `1` (or `loopback`) behind nginx or a load balancer, so rate limits see each visitor | off |

## API

All responses are JSON. Errors look like `{ "error": "...", "details": {...} }`.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/posts?type=&limit=&page=&sort=&category=` | List content → `{ data, total, page, limit }` |
| GET | `/api/posts/:slug` | One product or blog post (counts a view) |
| GET | `/api/pages/:slug` | Page content: `about`, `cart`, `wishlist`, `checkout`, `blog`, `gallery`, `shop`, `contact`, `empty-cart` |
| GET | `/api/products?ids=1,2` | Products for the cart or wishlist → `{ data, total }` |
| GET | `/api/categories?type=product\|blog` | Categories |
| GET | `/api/menus/main\|footer` | Menu items with nested `subs` |
| GET | `/api/translations?lang=az\|en` | UI strings `{ key: text }` |
| POST | `/api/contact` | `{ name, email, phone, message }` → `201 { id }` |
| POST | `/api/orders` | `{ customer, items: [{ productId, qty }] }` → `201 { id, total, items }` |

Admin endpoints live under `/api/admin` and need `Authorization: Bearer <token>`
from `POST /api/admin/login { password }`:

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/admin/summary` | Counts, recent orders and unread messages |
| GET, POST | `/api/admin/products` | List all products, or add one |
| GET, PUT, DELETE | `/api/admin/products/:id` | One product (`409` on delete if it was ordered) |
| GET | `/api/admin/orders?status=` | Orders with items and customer details |
| PATCH | `/api/admin/orders/:id` | `{ status }`: `new`, `confirmed`, `shipped`, `completed`, `cancelled` |
| GET | `/api/admin/messages?status=` | Contact messages (archived ones only with `status=archived`) |
| PATCH, DELETE | `/api/admin/messages/:id` | `{ status }`: `new`, `read`, `archived` |
| GET | `/api/admin/pages` | Page content |
| PUT | `/api/admin/pages/:slug` | `{ title, excerpt, content, featured }` |
| POST | `/api/admin/uploads` | Raw JPEG, PNG or WebP body (up to 15 MB), resized to at most 1600px with WebP copies → `201 { url, width, height }` |

- `type`: `product`, `blog`, `slide`, `partner`, `gallery`, `about-tab`,
  `testimonial`, `team-member`, `address`.
- `sort`: `default`, `newest`, `popular`, `price_asc`, `price_desc`.
- Products include `price`, `discount_price`, `has_discount` and `stock`,
  worked out on the server from `metas` (discounts apply between
  `discount_start_date` and `discount_end_date`, both inclusive).
- Orders are priced on the server and reduce stock in the same transaction; an
  order for more than the stock returns `409`.
- `customer` needs `firstName`, `lastName`, `email`, `phone`, `country`,
  `postCode`; `company` is optional.
