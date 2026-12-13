-- Customers section of the admin panel. Checkout is guest-only, so a customer
-- is everyone who ordered with the same email.

-- Stable key for admin URLs, so emails do not end up in browser history or logs
alter table public.orders
  add column customer_key text generated always as (md5(lower(email))) stored;

create index orders_customer_idx on public.orders (customer_key, created_at desc);

-- security_invoker: the RLS policies of orders apply, so only staff see everyone
create view public.customers with (security_invoker = true) as
select
  o.customer_key as id,
  min(lower(o.email)) as email,
  -- Most recent details
  (array_agg(o.customer_name order by o.created_at desc) filter (where o.customer_name is not null))[1] as name,
  (array_agg(o.phone order by o.created_at desc) filter (where o.phone is not null))[1] as phone,
  (array_agg(o.shipping_address ->> 'departamento' order by o.created_at desc))[1] as departamento,
  count(*)::int as orders_count,
  -- Same statuses the dashboard counts as sales
  (count(*) filter (where o.status in ('paid', 'shipped', 'delivered')))::int as paid_orders_count,
  coalesce(sum(o.total_cents) filter (where o.status in ('paid', 'shipped', 'delivered')), 0)::bigint as spent_cents,
  min(o.created_at) as first_order_at,
  max(o.created_at) as last_order_at
from public.orders o
group by o.customer_key;

revoke all on public.customers from public, anon, authenticated;
grant select on public.customers to authenticated, service_role;
