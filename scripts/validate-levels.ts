import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { normalizeLevelDefinition } from '../src/levels/validation';

const DATA_DIR = resolve(import.meta.dirname, '../src/levels/data');

const files = readdirSync(DATA_DIR)
  .filter((f) => f.endsWith('.json'))
  .sort();

let passed = 0;
let failed = 0;

for (const file of files) {
  const filePath = join(DATA_DIR, file);
  const raw: unknown = JSON.parse(readFileSync(filePath, 'utf8'));

  try {
    const level = normalizeLevelDefinition(raw, file);
    const id = level.id ?? file;
    const name = level.name ?? id;
    const clearable = level.grid.cells
      .flat()
      .filter((c) => c !== '' && c !== null && c !== 's').length;

    console.log(
      `  ok  ${file.padEnd(22)} "${name}" — ${level.grid.rows}x${level.grid.cols}, goal ${level.goal.tiles}/${clearable} tiles in ${level.goal.moves} moves`,
    );
    passed += 1;
  } catch (err) {
    console.error(`  FAIL ${file.padEnd(22)} ${(err as Error).message}`);
    failed += 1;
  }
}

console.log(
  `\n${passed} passed, ${failed} failed — ${files.length} levels total`,
);

if (failed > 0) {
  process.exit(1);
}
