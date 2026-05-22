
## Goal
Move products and job applications off of `localStorage` into Lovable Cloud so they sync across devices, give signed-in users a "My Applications" page, let admins review every submission (with uploaded documents) and update each application's status, and let applicants upload multiple documents in one gallery picker.

## 1. Database (single migration)

Create three storage buckets and three tables:

**Buckets**
- `product-media` (public read) — images / videos for products
- `application-docs` (private) — resumes, IDs, additional docs
- `application-docs` policies: user can upload/read under `{user_id}/...`, admins can read all

**Tables**
- `products` — id, name, price_cents, description, category, image, images[], videos[], stock, url, created_by, created_at, updated_at. RLS: everyone reads; only admins insert/update/delete.
- `applications` — id, user_id (nullable, for guest applies), role_id, role_title, name, email, phone, message, city_state, country, work_schedule, start_date, desired_salary, has_remote_experience, recent_employer, job_title, years_experience, relevant_skills, has_internet_and_computer, legally_authorized, agreed_no_guarantee, agreed_accurate, status (text, default 'submitted'), admin_note, documents (jsonb: `[{name, path, type, kind}]`), created_at, updated_at. RLS: user reads/inserts own; admin reads/updates all.
- `user_roles` — id, user_id, role enum('admin','user'). Plus `has_role(uuid, app_role)` security-definer function.
- Seed: nothing automatic — admins are promoted manually via the existing admin reset flow (next paragraph).

**Admin gate**: keep the existing `admin_settings.access_key` for the admin login page, and on successful admin auth call a new `promote_to_admin` server function that inserts a row into `user_roles` for the current signed-in user. That keeps the "0001" key working while RLS uses real role rows.

## 2. Storage layer refactor

Replace `productsStore` (localStorage) with a thin async wrapper around Supabase:
- `productsStore.list()` → `select * from products`
- `add/update/remove` → cloud writes, return promise
- Component callers switched to `useEffect` + state (or TanStack Query) — admin & shop pages updated accordingly.

Replace `applicationsStore` similarly. `applicationsStore.add` becomes a cloud insert that attaches `auth.user.id` when logged in.

Old localStorage is left intact only as a one-time read; we'll not migrate it automatically (the user has confirmed cross-device sync is the priority).

## 3. Apply flow (`src/routes/apply.tsx`)

- Step 5 "Documents" replaced with a single **multi-file gallery picker**: user picks any number of PDFs/images, each file is uploaded to `application-docs/{user_id or anon}/{appId}/` and stored in `documents[]` with `{name, path, kind}`. Resume is just one of the docs (with an optional "mark as resume" toggle, default first file).
- Submission inserts an `applications` row (with `user_id` if signed-in) plus the documents array.
- Banner: "Sign in to track your application status" if not logged in.

## 4. User "My Applications" page

New route `/_authenticated/applications`:
- Lists every application by the signed-in user, newest first.
- Shows role, submitted date, current status badge (submitted / under_review / interview / accepted / rejected), admin note if any, and the documents (signed URLs).
- "Apply for another role" button → `/apply` (multiple applications already allowed since each insert is independent).

Add link to it from the existing profile/nav menu.

## 5. Admin updates (`src/routes/admin.tsx`)

- **Products tab**: same UI, but reads/writes from cloud. Media upload now pushes file to `product-media` bucket (instead of base64 in localStorage) and stores the public URL.
- **Applications tab** (new or upgraded existing inquiries view): table of every application across all users; click row → drawer with all fields, document list (signed URLs to download/view), status dropdown, admin note textarea, Save button.

## 6. Multi-document upload component

New `src/components/MultiDocPicker.tsx`:
- Accepts `multiple`, mixed image/PDF/doc types.
- Uploads in parallel to Supabase storage, shows progress + thumbnails for images, filename chips for PDFs/docs.
- Returns `{name, path, kind}[]` to the parent.

Used in `apply.tsx` step 5.

## Technical notes
- Server functions live in `src/lib/products.functions.ts`, `src/lib/applications.functions.ts`, `src/lib/admin-roles.functions.ts`.
- Admin writes use `requireSupabaseAuth` + a server-side `has_role(userId, 'admin')` check (never trust the client).
- Signed document URLs are generated server-side and returned to the admin/user UI, expiring after 1 hour.
- Existing `inquiriesStore` and other localStorage stores left untouched for now.

## Out of scope (ask first if you want these)
- Migrating existing localStorage products / applications into the cloud.
- Email notifications when status changes.
- Storefront product caching / SSR.

Shall I proceed?
