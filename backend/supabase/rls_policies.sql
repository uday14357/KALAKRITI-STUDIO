-- =============================================================================
-- Kalakriti Studio — Supabase PostgreSQL Hardening (RLS on public schema)
-- =============================================================================
-- Run this script in the Supabase SQL Editor AFTER running Django migrations.
--
-- Why?
-- Django connects directly to PostgreSQL with the database owner/service role
-- and enforces strict owner-level isolation in the Django REST API.
-- However, Supabase automatically exposes the `public` schema via its Data API
-- (PostgREST) to the `anon` and `authenticated` roles if enabled.
-- Enabling Row Level Security (RLS) with NO permissive policies for `anon` or
-- `authenticated` blocks all direct browser/Data-API access to Django tables,
-- while Django's server-side PostgreSQL connection continues to work normally.
-- =============================================================================

DO $$
DECLARE
  tbl text;
  django_tables text[] := ARRAY[
    'accounts_user',
    'accounts_user_groups',
    'accounts_user_user_permissions',
    'customers_customer',
    'customers_customermeasurement',
    'designs_design',
    'inventory_inventoryitem',
    'inventory_inventorytransaction',
    'orders_order',
    'orders_orderitem',
    'orders_ordersequence',
    'orders_orderstatushistory',
    'payments_payment',
    'auth_group',
    'auth_group_permissions',
    'auth_permission',
    'django_admin_log',
    'django_content_type',
    'django_migrations',
    'django_session'
  ];
BEGIN
  FOREACH tbl IN ARRAY django_tables LOOP
    IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated;', tbl);
    END IF;
  END LOOP;
END $$;

-- Storage Bucket Setup Reminder (run in Supabase Dashboard -> Storage):
-- 1. Create a PRIVATE bucket named: kalakriti-designs (or match SUPABASE_STORAGE_BUCKET).
-- 2. Restrict allowed MIME types to: image/jpeg, image/png, image/webp.
-- 3. Set file size limit to 5 MB (5242880 bytes).
-- 4. Keep bucket PRIVATE — Django generates short-lived signed URLs for authenticated owners.
