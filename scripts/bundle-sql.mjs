// Joins the migrations into one file that can be pasted into Supabase's SQL editor.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../supabase/migrations/', import.meta.url);
const parts = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => `-- ===== ${f} =====\n${readFileSync(new URL(f, dir), 'utf8')}`);
writeFileSync(new URL('../supabase/setup.sql', import.meta.url),
  `-- Made by "npm run db:bundle" from supabase/migrations. Run once, on a new Supabase project.\nbegin;\n\n${parts.join('\n')}\ncommit;\n`);
console.log(`supabase/setup.sql written from ${parts.length} files.`);
