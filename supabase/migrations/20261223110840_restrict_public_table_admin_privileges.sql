-- Restrict table management to trusted roles. Do not change any app DML grants,
-- RLS policies, storage permissions, data, or service_role access.
DO $leaf$
DECLARE
  target record;
  administrative_privileges text := 'TRUNCATE, REFERENCES, TRIGGER';
  dml_signature_before text;
  dml_signature_after text;
  signature_sql constant text := $check$
    SELECT pg_catalog.md5(COALESCE(pg_catalog.string_agg(
      c.oid::text || ':' || role_name || ':' ||
      pg_catalog.has_table_privilege(role_name, c.oid, 'SELECT')::text ||
      pg_catalog.has_table_privilege(role_name, c.oid, 'INSERT')::text ||
      pg_catalog.has_table_privilege(role_name, c.oid, 'UPDATE')::text ||
      pg_catalog.has_table_privilege(role_name, c.oid, 'DELETE')::text,
      ',' ORDER BY c.oid, role_name), ''))
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN (VALUES ('anon'::name), ('authenticated'::name), ('service_role'::name)) AS roles(role_name)
    WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m','f')
  $check$;
BEGIN
  IF pg_catalog.current_setting('server_version_num')::integer >= 170000 THEN
    administrative_privileges := administrative_privileges || ', MAINTAIN';
  END IF;

  EXECUTE signature_sql INTO dml_signature_before;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(c.relacl) g
    WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m','f')
      AND g.grantee IN (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)
      AND g.privilege_type IN ('TRUNCATE','REFERENCES','TRIGGER','MAINTAIN')
      AND (c.relowner <> 'postgres'::regrole OR g.grantee = 0 OR g.is_grantable)
  ) THEN
    RAISE EXCEPTION 'Unexpected administrative grant; stop for manual review';
  END IF;

  FOR target IN
    SELECT DISTINCT n.nspname, c.relname
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(c.relacl) g
    WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m','f')
      AND c.relowner = 'postgres'::regrole
      AND g.grantee IN ('anon'::regrole::oid, 'authenticated'::regrole::oid)
      AND g.privilege_type IN ('TRUNCATE','REFERENCES','TRIGGER','MAINTAIN')
  LOOP
    EXECUTE pg_catalog.format('REVOKE %s ON TABLE %I.%I FROM anon, authenticated RESTRICT',
      administrative_privileges, target.nspname, target.relname);
  END LOOP;

  EXECUTE pg_catalog.format(
    'ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE %s ON TABLES FROM anon, authenticated',
    administrative_privileges);

  EXECUTE signature_sql INTO dml_signature_after;
  IF dml_signature_after IS DISTINCT FROM dml_signature_before THEN
    RAISE EXCEPTION 'Application DML privileges changed unexpectedly';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN (VALUES ('anon'::name), ('authenticated'::name)) AS roles(role_name)
    WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m','f')
      AND pg_catalog.has_table_privilege(role_name,c.oid,administrative_privileges)
  ) THEN
    RAISE EXCEPTION 'Client roles still have administrative table privileges';
  END IF;
END
$leaf$;
