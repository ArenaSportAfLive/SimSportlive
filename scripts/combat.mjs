import fs from 'node:fs/promises';
import path from 'node:path';
import { buildCombatState, COMBAT_M3U_URL } from './lib/combat.mjs';

const OUTPUT_PATH = path.resolve(process.cwd(), 'state/combat.json');

async function readPreviousState(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function main() {
  const previousState = await readPreviousState(OUTPUT_PATH);
  const nextState = await buildCombatState({
    m3uUrl: process.env.COMBAT_M3U_URL || COMBAT_M3U_URL,
    nowIso: new Date().toISOString(),
    previousState,
  });

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(nextState, null, 2)}\n`, 'utf8');

  console.log(
    `[combat] Updated ${path.relative(process.cwd(), OUTPUT_PATH)} | events=${nextState.stats.upcomingCount} | m3u=${nextState.stats.totalM3uEntries} | matchedChannels=${nextState.stats.matchedCombatChannels}`
  );
}

main().catch((err) => {
  console.error('[combat] Fatal error:', err);
  process.exitCode = 1;
});
