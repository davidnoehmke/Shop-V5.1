import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const migration = readFileSync(
  new URL('../../supabase/migrations/20261224193000_stripe_checkout_commerce.sql', import.meta.url),
  'utf8',
);

async function setup() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create schema core;
    create table auth.users(id uuid primary key);
    create or replace function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema public, core, auth to anon, authenticated, service_role;
    create table core.products (
      id uuid primary key, handle text not null, title text not null, status text not null
    );
    create table core.product_variants (
      id uuid primary key, product_id uuid not null references core.products(id),
      sku text, title text not null, price numeric not null, currency char(3) not null default 'EUR',
      track_inventory boolean not null default false, status text not null
    );
    create table core.variant_inventory (
      variant_id uuid, available_quantity numeric, reserved_quantity numeric, safety_stock numeric
    );
    create table core.media_assets (
      product_id uuid, source_url text, role text, position integer, created_at timestamptz default now()
    );
    grant select on core.products, core.product_variants, core.variant_inventory, core.media_assets to service_role;
  `);
  await db.exec(migration);
  await db.exec(`
    insert into core.products(id, handle, title, status) values
      ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aglaonema-easy-living-set', 'Aglaonema Easy Living Set', 'active');
    insert into core.product_variants(id, product_id, sku, title, price, currency, track_inventory, status) values
      ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'BUNDLE-AGL-EASY', 'Default Title', 52.99, 'EUR', false, 'active');
    insert into core.media_assets(product_id, source_url, role, position) values
      ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'https://cdn.example/plant.jpg', 'hero', 0);
  `);
  return db;
}

test('catalog lookup uses SSOT prices and rejects unknown variants', async () => {
  const db = await setup();
  try {
    await db.exec('set role service_role');
    const resolved = (await db.query(
      `select public.stripe_checkout_resolve_lines($1::jsonb) as lines`,
      [JSON.stringify([{sku: 'BUNDLE-AGL-EASY', quantity: 2}])],
    )).rows[0].lines;
    assert.equal(resolved[0].unit_amount_cents, 5299);
    assert.equal(resolved[0].line_total_cents, 10598);
    assert.equal(resolved[0].product_title, 'Aglaonema Easy Living Set');
    await assert.rejects(
      db.query(`select public.stripe_checkout_resolve_lines($1::jsonb)`, [JSON.stringify([{sku: 'MISSING', quantity: 1}])]),
      /variant_not_found/,
    );
  } finally {
    await db.close();
  }
});

test('pending orders snapshot items and webhook claims are idempotent', async () => {
  const db = await setup();
  try {
    await db.exec('set role service_role');
    const lines = (await db.query(
      `select public.stripe_checkout_resolve_lines($1::jsonb) as lines`,
      [JSON.stringify([{handle: 'aglaonema-easy-living-set', quantity: 1}])],
    )).rows[0].lines;
    const order = (await db.query(
      `select public.stripe_checkout_create_pending_order($1::jsonb, $2::jsonb) as order`,
      [JSON.stringify({locale: 'de'}), JSON.stringify(lines)],
    )).rows[0].order;
    assert.equal(order.total_cents, 5299);
    await db.query(`select public.stripe_checkout_attach_session($1::uuid, $2)`, [order.id, 'cs_test_1']);

    const first = (await db.query(
      `select public.stripe_checkout_claim_webhook_event('evt_1', 'checkout.session.completed', '{}'::jsonb) as claim`,
    )).rows[0].claim;
    await db.query(
      `select public.stripe_checkout_apply_session_event($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10)`,
      ['cs_test_1', 'checkout.session.completed', 'paid', 'pi_1', 'kunde@example.com', 'Kunde', null, null, null, 5299],
    );
    await db.query(`select public.stripe_checkout_finish_webhook_event('evt_1', 'processed', null)`);
    const second = (await db.query(
      `select public.stripe_checkout_claim_webhook_event('evt_1', 'checkout.session.completed', '{}'::jsonb) as claim`,
    )).rows[0].claim;
    assert.equal(first, 'claimed');
    assert.equal(second, 'duplicate');

    const paid = (await db.query(`select payment_status, order_status from core.orders where id = $1`, [order.id])).rows[0];
    assert.equal(paid.payment_status, 'paid');
    assert.equal(paid.order_status, 'paid');
  } finally {
    await db.close();
  }
});

test('anon cannot read orders and customers only read their own rows', async () => {
  const db = await setup();
  try {
    await db.exec(`
      insert into auth.users(id) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
      set role service_role;
    `);
    const lines = (await db.query(
      `select public.stripe_checkout_resolve_lines($1::jsonb) as lines`,
      [JSON.stringify([{sku: 'BUNDLE-AGL-EASY', quantity: 1}])],
    )).rows[0].lines;
    const order = (await db.query(
      `select public.stripe_checkout_create_pending_order($1::jsonb, $2::jsonb) as order`,
      [JSON.stringify({locale: 'de', customer_user_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'}), JSON.stringify(lines)],
    )).rows[0].order;

    await db.exec('reset role; set role anon');
    await assert.rejects(db.query('select * from core.orders'), /permission denied/);

    await db.exec(`reset role; set role authenticated; select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', false);`);
    const own = (await db.query('select id from core.orders')).rows;
    assert.equal(own.length, 1);
    assert.equal(own[0].id, order.id);

    await db.exec(`select set_config('request.jwt.claim.sub', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', false);`);
    assert.equal((await db.query('select id from core.orders')).rows.length, 0);
  } finally {
    await db.close();
  }
});
