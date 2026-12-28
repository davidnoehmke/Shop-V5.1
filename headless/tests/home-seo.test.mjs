import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
test('localized homepage has one descriptive H1 and natural metadata', () => {
  for (const [file, phrase, prefix] of [
    ['../app/routes/_index.tsx', 'LED-Pflanzenlampen für Zimmerpflanzen', ''],
    ['../app/routes/en._index.tsx', 'LED grow lights for houseplants', '/en'],
  ]) {
    const source = read(file);
    assert.equal((source.match(/<h1 /g) || []).length, 1);
    assert.ok(source.includes(phrase));
    const desc = source.match(/name: 'description', content: '([^']+)'/)?.[1];
    assert.ok(desc && desc.length >= 110 && desc.length <= 165);
    for (const path of ['/blogs/leafers-nice2know-blog/pflanzenlampe-dunkler-raum-zimmerpflanzen', '/blogs/leafers-nice2know-blog/pflanzenlicht-im-winter-led-abstand-dauer','/pages/anthurium-substrat']) {
      assert.ok(source.includes('to="' + prefix + path + '"'));
    }
  }
});
