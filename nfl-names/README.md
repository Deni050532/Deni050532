# What If NFL Team Names Became REAL?

69 s vertical cartoon (1080x1920, 30 fps, loops). V3 renders to `out/NFL_TEAMS_BECOME_REAL_V3_ULTIMATE.mp4`
(not in git, over GitHub's 100 MB file limit). V1 is `out/NFL_TEAMS_BECOME_REAL_FINAL.mp4`; V1 and V2 sources are in the git history.

- `web/` canvas engine, cast, effects, captions and the scenes. `scenes.js` is cued to the word times in `work/timeline.json`.
- `tools/voice_edit.py` cuts the V3 narration, `tools/align.py` word timing, `cues.mjs` scene cues for sound, `audio.py` original score and effects, `mix.py`, `render.mjs`, `finish.sh`.
- Not in git: the narration (`work/voice.wav`) and the ElevenLabs effect samples (`work/sfxsrc/`). They are needed to rebuild the sound.

Build: `node tools/cues.mjs; node tools/render.mjs work/frames 0-2069 4; python3 tools/audio.py work/timeline.json work;
python3 tools/mix.py work/voice.wav work/music.wav work/sfx.wav work/mix.wav; bash tools/finish.sh`

Fan-made parody with original character designs. Not affiliated with the NFL or any team.
