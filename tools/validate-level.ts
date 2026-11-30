import { validateLevel } from '../src/systems/LevelValidator';
import { FLOORS } from '../src/data/level';

const report = validateLevel();
console.log('=== The Forgotten Ward — level validation ===');
console.log(report.stats);
for (const f of FLOORS) {
  console.log(`floor ${f.id}: ${f.rooms.length} rooms, ${f.doors.length} doors, ${f.things.length} things`);
}
const errors = report.issues.filter((i) => i.level === 'error');
const warns = report.issues.filter((i) => i.level === 'warn');
for (const i of errors) console.log('ERROR', i.code, '-', i.message);
for (const i of warns) console.log('WARN ', i.code, '-', i.message);
console.log(report.ok ? 'RESULT: OK' : `RESULT: ${errors.length} errors`);
(globalThis as any).process?.exit(report.ok ? 0 : 1);
