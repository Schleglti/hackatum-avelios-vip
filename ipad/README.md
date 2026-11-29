# AMI · the anamnesis app (iPad)

Native SwiftUI app where the student takes the history during the VIP conversation: German Anamnesebogen or
international format, questions & answers with on-device speech, Pencil handwriting, and **Submit**.

Submit sends the notes to the stage server in the format of [`docs/anamnesis_format.md`](../docs/anamnesis_format.md)
(`POST /api/anamnesis`, fields keyed like `[[anamnesis]]` in `cases/migraine.toml`, plus the page as a handwritten PNG).
The website (`web/site/`) then shows "Received" and the evaluation.

```
python3 scripts/stage_server.py                 # on the Mac; prints the address for the iPad
open ipad/Anamnese.xcodeproj                    # pick your iPad, Run (needs your Apple account in Xcode)
```
In the app: Settings → server address = the printed address without `/api/anamnesis` (e.g. `http://192.168.1.23:8000`).
Case **Headache** opens the prepared demo (Emma Clarke): prewritten questions, the answers in real handwriting (cut from a real page), an empty line where an asked question has no note. The project is generated from `project.yml` (`xcodegen generate`).

Developed in its own repo (Zukipany/anamnesis-oberarzt, branch feature/ipad-app); this folder is a snapshot.
