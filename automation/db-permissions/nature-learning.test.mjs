import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const migration = readFileSync(new URL('../../supabase/migrations/20261202220526_nature_learning_publications.sql', import.meta.url), 'utf8');
const onDemandMigration = readFileSync(new URL('../../supabase/migrations/20261224103000_nature_learning_ondemand_reads.sql', import.meta.url), 'utf8');
const levels = ['discover', 'understand', 'deepen', 'research'];
async function setup(count = 50) {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
  await db.exec(migration);
  await db.exec(onDemandMigration);
  await db.exec('set role service_role');
  await db.query('insert into public.nature_learning_releases(release_id,metadata) values ($1,$2)',
    ['test-release', {levels: levels.map(id => ({id})), biomes: [{id: 'wetlands'}]}]);
  await db.query('insert into public.nature_learning_sources values ($1,$2,$3)',
    ['test-release', 'reference', {id: 'reference', url: 'https://example.org/reference'}]);
  for (let i = 0; i < count; i++) {
    const id = `plant-${i}`;
    await db.query('insert into public.nature_learning_items(release_id,slug,kind,payload) values ($1,$2,$3,$4)',
      ['test-release', id, 'plant', {id, scientific_name: `Testus species${i}`, source_ids: ['reference'], levels: levels.map(id => ({
        id, text: {de: 'Ausführlicher deutscher Lerntext für diesen Test.', en: 'Detailed English learning content for this test.'}, source_ids: ['reference']
      }))}]);
  }
  for (const id of ['scenario-one', 'scenario-two']) await db.query(
    'insert into public.nature_learning_items(release_id,slug,kind,payload) values ($1,$2,$3,$4)',
    ['test-release', id, 'scenario', {id, model_kind: 'qualitative-teaching-scenario', source_ids: ['reference']}]);
  return db;
}
const publish = db => db.query("select public.publish_nature_learning_release('test-release') as result");

test('publication validates references atomically and exposes only the complete snapshot', async () => {
  const db = await setup();
  try {
    await db.exec(`update public.nature_learning_items set payload=jsonb_set(payload,'{levels,2,source_ids}','["missing-source"]') where slug='plant-0'`);
    await assert.rejects(publish(db), /Unresolved source/);
    assert.equal((await db.query('select count(*)::int as n from public.nature_learning_public_releases')).rows[0].n, 0);
    await db.exec(`update public.nature_learning_items set payload=jsonb_set(payload,'{levels,2,source_ids}','["reference"]') where slug='plant-0'`);
    const result = (await publish(db)).rows[0].result;
    assert.equal(result.plants, 50); assert.equal(result.scenarios, 2);
    assert.match(result.content_sha256, /^[a-f0-9]{64}$/);
    await db.query('insert into public.nature_learning_releases(release_id) values ($1)', ['hidden-draft']);
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`reset role; set role ${role}`);
      const visible = (await db.query('select release_id,snapshot from public.nature_learning_public_releases')).rows;
      assert.equal(visible.length, 1); assert.equal(visible[0].snapshot.plants.length, 50);
      assert.deepEqual((await db.query('select release_id from public.nature_learning_releases')).rows, [{release_id: 'test-release'}]);
      await assert.rejects(db.query('select * from public.nature_learning_items'), /permission denied/);
      await assert.rejects(db.query('select * from public.nature_learning_sources'), /permission denied/);
      await assert.rejects(db.query("update public.nature_learning_releases set status='retired'"), /permission denied/);
      await assert.rejects(publish(db), /permission denied/);
    }
  } finally { await db.close(); }
});

test('published content is immutable and retirement preserves the original snapshot', async () => {
  const db = await setup();
  try {
    await publish(db);
    const before = (await db.query('select content_sha256,snapshot from public.nature_learning_public_releases')).rows[0];
    await assert.rejects(db.exec("update public.nature_learning_releases set snapshot='{}'"), /immutable/);
    await assert.rejects(db.exec("delete from public.nature_learning_releases"), /cannot be deleted/);
    await assert.rejects(db.exec("update public.nature_learning_releases set status='draft'"), /immutable/);
    await assert.rejects(db.exec("update public.nature_learning_items set sort_order=99 where slug='plant-0'"), /Only draft/);
    await assert.rejects(db.exec("delete from public.nature_learning_sources"), /Only draft/);
    await assert.rejects(db.query('insert into public.nature_learning_sources values ($1,$2,$3)',
      ['test-release', 'extra', {id: 'extra', url: 'https://example.org/extra'}]), /Only draft/);
    await assert.rejects(publish(db), /draft release/);
    await db.exec("update public.nature_learning_releases set status='retired'");
    assert.equal((await db.query('select * from public.nature_learning_public_releases')).rows.length, 0);
    await db.exec("update public.nature_learning_releases set status='published'");
    assert.deepEqual((await db.query('select content_sha256,snapshot from public.nature_learning_public_releases')).rows[0], before);
  } finally { await db.close(); }
});

test('insufficient species, incomplete translations and repeated levels cannot publish', async () => {
  const db = await setup(49);
  try {
    await assert.rejects(db.exec(`insert into public.nature_learning_releases(release_id,status,snapshot,content_sha256,published_at)
      values ('bypass-insert','published','{}',repeat('0',64),now())`), /created as drafts/);
    await assert.rejects(db.exec(`update public.nature_learning_releases set status='published',snapshot='{}',content_sha256=repeat('0',64),published_at=now()`), /at least 50/);
    await assert.rejects(publish(db), /at least 50/);
    await db.exec(`insert into public.nature_learning_items select release_id,'plant-final',kind,sort_order,
      jsonb_set(jsonb_set(payload,'{id}','"plant-final"'),'{scientific_name}','"Testus finalis"') from public.nature_learning_items where slug='plant-0'`);
    await db.exec(`update public.nature_learning_items set payload=jsonb_set(payload,'{levels,3,text,en}','""') where slug='plant-final'`);
    await assert.rejects(publish(db), /Incomplete bilingual/);
    await db.exec(`update public.nature_learning_items set payload=jsonb_set(payload,'{levels,3,text,en}','"Restored English learning explanation."') where slug='plant-final'`);
    await db.exec(`update public.nature_learning_items set payload=jsonb_set(payload,'{levels,3,id}','"discover"') where slug='plant-final'`);
    await assert.rejects(publish(db), /four distinct/);
    await db.exec(`update public.nature_learning_items set payload=jsonb_set(payload,'{levels,3,id}','"research"') where slug='plant-final'`);
    await assert.rejects(db.exec(`update public.nature_learning_releases set status='published',snapshot='{}',content_sha256=repeat('0',64),published_at=now()`), /must match/);
  } finally { await db.close(); }
});

test('anonymous readers can load a scenario index and one scenario bundle', async () => {
  const db = await setup();
  try {
    await publish(db);
    await db.exec('reset role; set role anon');
    const index = (await db.query('select public.nature_learning_index() as payload')).rows[0].payload;
    assert.equal(index.release_id, 'test-release');
    assert.equal(index.scenarios.length, 2);
    assert.equal(index.scenarios[0].id, 'scenario-one');
    assert.equal(index.plants.length, 50);
    assert.equal(index.scenarios[0].variants, undefined);
    const detail = (await db.query("select public.nature_learning_scenario_detail('scenario-one') as payload")).rows[0].payload;
    assert.equal(detail.scenario.id, 'scenario-one');
    assert.equal((await db.query("select public.nature_learning_scenario_detail('missing-scenario') as payload")).rows[0].payload, null);
    await assert.rejects(db.query("select public.nature_learning_scenario_detail('NOPE')"), /scenario id/);
    await db.exec('reset role');
    await db.exec("update public.nature_learning_releases set status='retired'");
    await db.exec('set role anon');
    assert.equal((await db.query('select public.nature_learning_index() as payload')).rows[0].payload, null);
  } finally { await db.close(); }
});
