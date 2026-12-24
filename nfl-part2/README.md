# What If NFL Team Names Became REAL? (Part 2)

77.6 s vertical cartoon (1080x1920, 30 fps, loops). Renders to `out/NFL_TEAMS_BECOME_REAL_PART_2_FINAL_MASTER.mp4` (not in git, over GitHub's 100 MB file limit).
Built on the engine and cast of Part 1 (`../nfl-names`).

- `web/engine.js`, `fx.js`, `text.js`, `main.js` stadium, camera, light, effects, captions, HUD and compositor.
- `web/cast.js` returning characters. `web/cast2.js` new ones: Titan, Raven, steelworkers, Texans, Bills fan, fortress, trucks, table and other props.
- `web/cast3.js` articulated animals (tiger, jaguar, panther, ram, longhorn, horse), bushes, colossal foot, scoreboard. Earlier FINAL cut in git history: e06cfa0; the ULTIMATE cut is the commit before FINAL MASTER.
- `web/scenes.js` every scene, cued to the word times in `work/timeline.json`.
- `tools/voice_edit.py` re-cuts the pauses only (the narration is never sped up), `align.py` word timing (`words.json`), `cues.mjs` scene cues for sound, `audio.py` original score and effects, `mix.py`, `render.mjs`, `finish.sh`.
- Not in git: the narration (`work/voice.wav`) and the ElevenLabs effect samples (`work/sfxsrc/`). They are needed to rebuild the sound.

New episode: copy this folder, record a narration, run `align.py` and `voice_edit.py`, edit the caption list in `text.js`, then replace the scenes in `scenes.js`.

Build: `node tools/cues.mjs; node tools/render.mjs work/frames 0-2327 4; python3 tools/audio.py work/timeline.json work;
python3 tools/mix.py work/voice.wav work/music.wav work/sfx.wav work/mix.wav; bash tools/finish.sh`

Fan-made parody with original character designs. Not affiliated with the NFL or any team.
