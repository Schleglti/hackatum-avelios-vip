# AMI · the anamnesis app (iPad)

Native SwiftUI app where the student takes the history during the conversation with Emma: questions prepared before the
talk, answers in Apple Pencil handwriting or on-device dictation, and **Submit**. English by default; German (with the
German Anamnesebogen) one switch away in Settings.

Submit sends the notes to the stage server in the format of [`docs/anamnesis_format.md`](../docs/anamnesis_format.md)
(`POST /api/anamnesis`, fields keyed like `[[anamnesis]]` in `cases/migraine.toml`) together with a picture of the
filled question page. The website (`web/site/`) then scans the page and shows the evaluation.

```
python3 scripts/stage_server.py                 # on the Mac; prints the address for the iPad
open ipad/Anamnese.xcodeproj                    # pick your iPad, Run (needs your Apple account in Xcode)
```
In the app: Settings → server address = the printed address (e.g. `http://192.168.1.23:8000`), or join a session with
the 4-digit code / QR code shown on the website.

- **Headache** opens the prepared demo (Emma Clarke, 28): prewritten questions; **Next question** writes the prepared
  handwritten answers one by one, ending with *Possible diagnoses → Migraine*.
- **Live mode** (server started with `--live`): Start notes starts the conversation with Emma on the website.
- **Pitch:** on the real iPad, slide buttons move the pitch deck on the Mac (`POST /api/present`); hidden in the simulator.

The project is generated from `project.yml` (`xcodegen generate`). Developed in its own repo
(Zukipany/anamnesis-oberarzt, `main`); this folder is a copy of its `ios/` folder.
