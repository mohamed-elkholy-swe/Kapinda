import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

async function moduleUrl(file, dependency) {
  const source = await readFile(new URL('../src/' + file + '.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  });
  return 'data:text/javascript;base64,' + Buffer.from(outputText.replace('./restaurantCategories', dependency)).toString('base64');
}
const categoriesModule = await moduleUrl('restaurantCategories');
const { cuisineKey, cuisineIconPosition } = await import(await moduleUrl('cuisines', categoriesModule));
const { restaurantCategoryLabel } = await import(categoriesModule);

test('category labels and illustrations follow the database record', () => {
  const saved = [{ id: 'existing-id', nameAr: 'سوشي', nameEn: 'Sushi bar', iconIndex: 9 }];
  assert.equal(cuisineKey('سوشي', saved), 'existing-id');
  assert.equal(cuisineKey('Sushi bar', saved), 'existing-id');
  assert.equal(restaurantCategoryLabel('existing-id', saved, (_ar, en) => en), 'Sushi bar');
  assert.equal(cuisineIconPosition(saved[0].iconIndex), (100 / 3) + '% 100%');
});
test('legacy assignments resolve to the illustrated record and unrelated categories retain their ID', () => {
  const saved = [
    { id: 'local1', nameAr: 'كَبْدَة' },
    { id: 'existing-kebda-id', nameAr: 'كبدة', nameEn: 'Kebda', iconIndex: 5 },
    { id: 'custom', nameAr: 'مأكولات بحرية', nameEn: 'Seafood' },
  ];
  assert.equal(cuisineKey('local1', saved), 'existing-kebda-id');
  assert.equal(cuisineKey('Seafood', saved), 'custom');
  assert.equal(cuisineKey('unrecognized', saved), 'unrecognized');
});
