-- An order charged online cannot be cancelled or marked as refunded unless the
-- money went back: that also sets payment_state, which only the server writes
-- (server/utils/payments.ts).
create function public.orders_require_refund()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.payment_state = 'approved'
    and new.payment_state is distinct from 'refunded'
    and new.status in ('cancelled', 'refunded')
    and new.status <> old.status
  then
    raise exception 'Este pedido se pagó en línea: primero hay que devolver el dinero al cliente'
      using errcode = 'P0005';
  end if;
  return new;
end;
$$;

revoke execute on function public.orders_require_refund() from public, anon, authenticated;

create trigger orders_require_refund
  before update of status on public.orders
  for each row execute function public.orders_require_refund();
