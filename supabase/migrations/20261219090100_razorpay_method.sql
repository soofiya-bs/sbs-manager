-- Online payments collected through Razorpay (UPI, cards, netbanking).
-- Kept in its own migration: a new enum value cannot be used in the same
-- transaction that adds it.
alter type public.payment_method add value if not exists 'razorpay';
