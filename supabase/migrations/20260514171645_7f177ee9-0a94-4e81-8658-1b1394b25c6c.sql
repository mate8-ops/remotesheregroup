create table public.refund_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  transaction_id uuid not null,
  reason text,
  status text not null default 'pending',
  payout_method text,
  payout_payment_method_id uuid,
  admin_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.refund_requests enable row level security;

create policy "Users view own refund requests"
on public.refund_requests for select
using (auth.uid() = user_id);

create policy "Users create own refund requests"
on public.refund_requests for insert
with check (auth.uid() = user_id);

create index refund_requests_status_created_idx on public.refund_requests (status, created_at desc);
create index refund_requests_user_idx on public.refund_requests (user_id);
create index refund_requests_tx_idx on public.refund_requests (transaction_id);