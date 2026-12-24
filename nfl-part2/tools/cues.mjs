// node tools/cues.mjs -> work/cues.json (scene cue times straight from web/scenes.js, so sound can't drift from picture)
import { build } from '../web/scenes.js'; import fs from 'fs';
const S = build(JSON.parse(fs.readFileSync(new URL('../work/timeline.json', import.meta.url))));
fs.writeFileSync(new URL('../work/cues.json', import.meta.url), JSON.stringify(S.cues, null, 1)); console.log(S.cues);
