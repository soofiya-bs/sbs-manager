-- Razorpay: link each pending payment to a Razorpay order, and confirm it
-- exactly once when Razorpay reports success (browser callback or webhook,
-- whichever arrives first).

alter table public.payments
  add column razorpay_order_id   text unique check (razorpay_order_id is null or razorpay_order_id ~ '^order_[A-Za-z0-9]{6,40}$'),
  add column razorpay_payment_id text unique check (razorpay_payment_id is null or razorpay_payment_id ~ '^pay_[A-Za-z0-9]{6,40}$');

/** Remembers the Razorpay order created for a pending payment. Service role only. */
create or replace function public.attach_razorpay_order(p_payment_id uuid, p_order_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.payments
  set razorpay_order_id = p_order_id
  where id = p_payment_id and status = 'pending';
  if not found then
    raise exception 'This payment is not awaiting payment.' using errcode = 'P0001';
  end if;
end;
$$;

/**
 * Marks a payment paid from a verified Razorpay success. Idempotent: a repeat
 * confirmation of the same Razorpay payment returns 'already_paid'. The order
 * and amount must match what was issued, so a signature for one order can
 * never settle another payment.
 */
create or replace function public.confirm_razorpay_payment(
  p_order_id text,
  p_razorpay_payment_id text,
  p_amount_paise integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
  v_problem text;
  v_admin uuid;
begin
  select * into v_payment from public.payments p where p.razorpay_order_id = p_order_id for update;
  if not found then
    return 'unknown_order';
  end if;
  if v_payment.status = 'paid' and v_payment.razorpay_payment_id = p_razorpay_payment_id then
    return 'already_paid';
  end if;

  if v_payment.status = 'paid' then
    v_problem := 'paid_elsewhere'; -- settled another way first; refund in Razorpay
  elsif v_payment.status <> 'pending' then
    v_problem := 'not_payable';    -- cancelled or refunded meanwhile
  elsif v_payment.amount_paise <> p_amount_paise then
    v_problem := 'amount_mismatch';
  end if;

  if v_problem is not null then
    -- Money was taken that we will not record automatically: tell the admins.
    for v_admin in select id from public.profiles where role = 'admin' and is_active loop
      perform public.notify(v_admin, 'payment_issue', 'Razorpay payment needs review',
        'Payment ' || p_razorpay_payment_id || ' (' || replace(v_problem, '_', ' ') || '). Check it in Razorpay.',
        '/payments/' || v_payment.id);
    end loop;
    return v_problem;
  end if;

  update public.payments
  set status = 'paid',
      method = 'razorpay',
      transaction_ref = p_razorpay_payment_id,
      razorpay_payment_id = p_razorpay_payment_id,
      paid_at = now(),
      recorded_by = null
  where id = v_payment.id;
  return 'paid';
end;
$$;

revoke execute on function public.attach_razorpay_order(uuid, text) from public, anon, authenticated;
revoke execute on function public.confirm_razorpay_payment(text, text, integer) from public, anon, authenticated;
grant execute on function public.attach_razorpay_order(uuid, text) to service_role;
grant execute on function public.confirm_razorpay_payment(text, text, integer) to service_role;
