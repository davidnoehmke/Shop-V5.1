import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parse, Kind} from 'graphql';

const source = readFileSync(new URL('../app/routes/search.tsx', import.meta.url), 'utf8');

function querySelections(name) {
  const start = source.indexOf(`const ${name} = \`#graphql`);
  assert.notEqual(start, -1, `${name} must exist`);
  const body = source.slice(start + `const ${name} = \`#graphql`.length).split('${')[0];
  const document = parse(body);
  return document.definitions.find((node) => node.kind === Kind.OPERATION_DEFINITION).selectionSet.selections;
}

function enumArgument(selection, name) {
  const argument = selection.arguments.find((arg) => arg.name.value === name);
  assert.ok(argument, `${selection.name.value} must explicitly set ${name}`);
  assert.equal(argument.value.kind, Kind.ENUM);
  return argument.value.value;
}

test('predictive product availability matches regular product results', () => {
  const regular = querySelections('SEARCH_QUERY').find((field) => field.alias?.value === 'products');
  const predictive = querySelections('PREDICTIVE_SEARCH_QUERY').find((field) => field.name.value === 'predictiveSearch');
  assert.ok(regular);
  assert.ok(predictive);
  assert.equal(enumArgument(regular, 'unavailableProducts'), 'HIDE');
  assert.equal(enumArgument(predictive, 'unavailableProducts'), 'HIDE');
  assert.deepEqual(predictive.selectionSet.selections.map((selection) => selection.name.value), ['articles', 'collections', 'pages', 'products', 'queries']);
});

test('English route reuses the same search loader and availability policy', () => {
  const english = readFileSync(new URL('../app/routes/en.search.tsx', import.meta.url), 'utf8');
  assert.match(english, /export\s*\{[^}]*\bloader\b[^}]*\}\s*from\s*['"]\.\/search['"]/);
});
