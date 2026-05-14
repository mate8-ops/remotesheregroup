## 1. Fix card-expiry validation

**File:** `src/lib/wallet.functions.ts`
- Update `cardSchema.expYear` to `z.number().int().min(currentYear).max(currentYear + 30)` and accept either a 2-digit or 4-digit year (form already converts `<100` → `+2000`, so the real fix is widening the upper bound and making the form bullet-proof).

**File:** `src/routes/wallet.tsx`
- Tighten the MM/YY parser: split MM and YY into two separate inputs (`MM` 01–12, `YY` 2-digit), auto-prefix `20` for YY, and validate before submit so the user sees a friendly inline error instead of the raw Zod payload.
- Surface server validation errors as readable text under the form (currently the JSON dump is shown).

## 2. Replace the refund/return policy site-wide

**New canonical copy** (used everywhere):

> **Refund, Return & Cancellation Policy**
> Thank you for shopping with us. Please read this policy carefully before making a purchase.
>
> **Nature of Products** — All items sold on this website are pre-owned (used) and may show signs of wear. Items are sold "as-is" unless otherwise stated.
>
> **Cancellations** — Orders can only be canceled within **12 hours** of placing the order. After this period orders may already be processed and cannot be canceled.
>
> **Returns** — We accept returns only if the item arrives damaged **or** is significantly different from the description. You must contact us within **3 days of delivery** to request a return. Returned items must be in the same condition as received.
>
> **Refunds** — Once your return is received and inspected, we will notify you of approval. If approved, refunds are sent to your original payment method (or wallet, if you choose). Processing time: **3–10 business days**.
>
> **Non-Returnable Items** — Due to the nature of used items, products sold "as-is" are not eligible for return unless defective or misrepresented.

**Files updated:**
- `src/routes/refund-policy.tsx` — rewrite with the new sections via `LegalLayout`.
- `src/lib/wallet.functions.ts` — change `REFUND_WINDOW_DAYS = 3`, `REFUND_WINDOW_LABEL = "3 days"`.
- `src/routes/orders.tsx` — update the helper sentence to "Request a refund within 3 days of delivery. Refunds are reviewed by our team and processed in 3–10 business days."
- `src/routes/cart.tsx` (if it references the old window) — same wording.

## 3. Refund flow becomes admin-reviewed (manual)

Currently `requestRefund` instantly credits the wallet. The new flow:

1. **User** clicks "Request refund" on `/orders` → creates a **pending** `refund_request` row, posts a notification ("Refund requested — under review"). No money moves.
2. **Admin** sees a new **Refund requests** tab in `/admin` listing pending requests with order details. Each row has two action buttons:
   - **Refund to wallet** → credits the user's wallet, marks the original transaction `refunded`, inserts a `refund` transaction, marks the request `approved` with `payout_method = 'wallet'`, notifies the user.
   - **Refund to card** → marks the original transaction `refunded`, inserts a `refund` transaction with `metadata.payout_method = 'card'` and the chosen `payment_method_id`, marks the request `approved`, notifies the user "Refund issued to your card •••• 1234, 3–10 business days".
   - **Reject** → marks the request `rejected`, notifies the user with the admin's reason.

### Database migration (new table)

```sql
create table public.refund_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  transaction_id uuid not null,
  reason text,
  status text not null default 'pending',          -- pending | approved | rejected
  payout_method text,                               -- wallet | card
  payout_payment_method_id uuid,
  admin_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.refund_requests enable row level security;
create policy "Users view own refund requests" on public.refund_requests
  for select using (auth.uid() = user_id);
create policy "Users create own refund requests" on public.refund_requests
  for insert with check (auth.uid() = user_id);
-- Admin actions go through the service-role client (admin key gated), so no UPDATE policy for end users.
create index on public.refund_requests (status, created_at desc);
```

### Server function changes (`src/lib/wallet.functions.ts`)

- `requestRefund` — stop crediting balance; insert a `refund_requests` row (status `pending`) after validating the window, and notify the user.

### Admin server functions (`src/lib/admin.functions.ts`)

- `adminListRefundRequests({ adminKey, status? })` — returns pending/approved/rejected requests joined with the underlying transaction + user email.
- `adminApproveRefund({ adminKey, refundRequestId, payoutMethod: 'wallet' | 'card', paymentMethodId? , note? })` — performs the credit (wallet) or records the card payout, updates transaction + request, sends notification.
- `adminRejectRefund({ adminKey, refundRequestId, note })` — marks rejected + notifies user.

### Admin UI (`src/routes/admin.tsx`)

- Add **Refund requests** tab. List shows: requested at, user email, order description, amount, reason, status. Pending rows expose **Refund to wallet** / **Refund to card** (dropdown of that user's cards) / **Reject** (textarea for note).

### Orders page (`src/routes/orders.tsx`)

- Show pending requests inline ("Refund requested — under review") and disable the Request-refund button when a pending request already exists for that transaction.

## Out of scope
- Real card refunds via Stripe — `Refund to card` records the intent and notifies the user; wiring real Stripe refunds is a separate task and will be added when Lovable Payments is enabled.