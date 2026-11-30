-- Spec 0016: the super admin role value. Alone in its file, because Postgres
-- cannot use a new enum value in the transaction that adds it.
alter type public.member_role add value 'super_admin';
