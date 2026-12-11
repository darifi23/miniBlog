# MiniBlog

A curated storytelling platform: read, write, draft, schedule, like, bookmark
and respond to stories. React 19 + Vite + Tailwind CSS frontend, Express 5 +
MongoDB (Mongoose) backend, JWT auth, Cloudinary image uploads.

## Features

- Public story feed with search, tag/category filters, sorting and pagination
- Clean slug URLs (`/posts/my-story`), SEO meta/Open Graph/JSON-LD, dynamic
  `sitemap.xml` and `robots.txt` from the API
- Editor with cover image, attachments, categories, tags, SEO fields,
  preview, local autosave, and draft / publish / schedule states
- Likes, bookmarks, comments (with delete), share, related stories
- Dashboard with stats, drafts, bookmarks, profile editing, and an admin
  user/role panel for admin accounts
- Newsletter subscription storage ("Slow Brew")
- Stories API (`/api/stories`) with the same visibility rules as posts

## Quick start (local)

Prerequisites: Node.js 20+ and a MongoDB connection string (local or Atlas).

```bash
# Backend
cd backend
npm install
cp .env.example .env   # fill in MONGO_URI and JWT_SECRET (+ Cloudinary for uploads)
npm run dev            # http://127.0.0.1:5000

# Frontend (second terminal)
cd frontend
npm install
npm run dev            # http://127.0.0.1:5173 (proxies /api to the backend)
```

Or from the repo root, after installing in all three folders: `npm start`.

## Verify

```bash
npm test     # backend Jest/Supertest (in-memory Mongo) + frontend unit tests
npm run lint # frontend ESLint
npm run build
npm run smoke  # end-to-end API smoke check, no credentials needed
```

## Configuration

See `backend/.env.example`. Uploads require Cloudinary credentials; without
them the API returns a clear 503 instead of silently dropping files. The
first admin must be promoted directly in the database
(`db.users.updateOne({email: "..."}, {$set: {role: "admin"}})`); afterwards
admins can manage roles from the dashboard.

## Audit report

The December 2026 full audit, fixes and remaining work are documented in
[docs/FINAL_AUDIT_REPORT.md](docs/FINAL_AUDIT_REPORT.md).
