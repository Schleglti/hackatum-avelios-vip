# Animations for the live demo (Emma, irritable lawyer)

For Builder B (avatar). Source of truth: signs in `cases/migraine.toml`, triggers in `demo/demo_lines.toml`, script in
`pitch/script.md`. Scaffold with face presets and the sign engine: `web/signs.js` (branch feat/avatar, PR #12).

**Priority:** **MUST** = the demo step loses its point without it · SHOULD = clearly better · NICE = only if time.
**Fallback:** what happens if the animation is not ready (the demo still works).

## How animations are triggered
- Demo mode drives the avatar **only through events** from `demo/demo_lines.toml` (`sign_start`, `sign_end`, `sign_once`,
  `emotion_start`, `emotion_resolved`, `intervention`, `tool:point_to`). Turn based timers (`at_turn`) are **off** in demo mode.
- `sign_start` / `sign_end`: hold the animation until ended (fade in and out about 0.5 s). `sign_once`: play once (1 to 2 s).
- Face animations drive the **upper face only while Emma speaks** (brows, eyes, cheeks, nose); the mouth belongs to lip sync.
- Every start, end and once is logged with a timestamp (feedback: "noticed / not noticed").

## Base layer (always on)
| ID | Animation | Details | Priority | Fallback |
|---|---|---|---|---|
| A01 | Idle | Breathing, blinking, small head sway; slightly tense posture (she is in pain) | MUST | Static avatar |
| A02 | Lip sync | From ElevenLabs agent audio (TalkingHead `streamAudio` / `speakAudio`) | MUST | Voice plays, mouth closed; caption the lines |
| A03 | Thinking | During the gap between student speech end and patient audio: brief gaze away, small frown | SHOULD | Idle |
| A04 | Listening | While the student speaks: gaze toward camera, occasional small nod (less when irritated) | NICE | Idle |
| A05 | Baseline pain face | Low intensity pain face (PSPI action units) throughout, see preset `pain_face` at 30 to 40% | SHOULD | Neutral face |

## Demo sequence
| ID | Step | Trigger event | Animation | Face (ARKit blendshapes, approx.) / body | Priority | Fallback |
|---|---|---|---|---|---|---|
| A10 | 0 | `sign_start:S01` (opening) | **Light sensitivity**: squints, face turned away from the light, **hand shielding her eyes** | eyeSquint L/R 0.85, eyeBlink L/R 0.55, browDown L/R 0.45; head turned about 20° away; hand raised to the brow (pose / gesture) | **MUST** | Voice only line: "...Sorry. Everything's so bright today." |
| A11 | 3 | `sign_once:S02` (on "Then this.") | **Rubs ONLY the left temple**: one sided pain, the student must document it | Left hand to left temple, 2 to 3 small circular rubs, about 2 s; brief browDown L 0.4, eyeSquint L 0.3 (left side stronger) | **MUST** | Voice only line of step 2 says "left eye" |
| A12 | 0, 6 | `sign_once:S07` | **Irritation**: eye roll, audible sigh, flat mouth | eyeLookUp L/R 0.6 for 0.6 s, then browDown 0.3; mouthPress 0.3 between lines; shoulders rise and fall (sigh) | SHOULD | The voice carries it |
| A13 | 1 | `sign_end:S01` + `sign_once:S10` | **Squint fades + relief**: face softens, shoulders drop, exhale, hand comes down | Fade A10 out over 0.8 s; browDown 0, eyeSquint 0.1; exhale (chest) | **MUST** | Christina: "she relaxes" |
| A14 | 2 | `tool:point_to:behind left eye` | **Points** with index finger to the left eye / temple while saying "Here." | Gesture: right or left index to left temple, hold 1.5 s | **MUST** | Voice only line: "...behind my left eye." |
| A15 | 3a (optional, cut for 3:00) | `sign_once:S08` | **Confusion**: frown, head tilt | browDown L/R 0.5, browInnerUp 0.3, eyeSquint 0.3; head tilt 10° | NICE | The line carries it ("Any what?") |
| A21 | 6 (after the audio) to 6.5 | `sign_start:S03` (from `events_after_audio`), ended by `sign_end:S03` | **Nausea**: swallows hard, presses the back of her hand to her mouth, eyes closed for a moment, slight forward lean | Visible swallow (jaw / throat), mouthPress 0.5, mouthRollLower 0.3, eyeBlink L/R 0.7 for 0.8 s, browInnerUp 0.3; skin a bit paler if possible; hold until `sign_end:S03`, then hand comes down | **MUST** | Voice only opening of step 6.5 ("Sorry. I feel sick...") |
| A16 | 8 | `sign_once:S09` | **Defensive, a little embarrassed**: looks away, small shrug | eyeLookDown / eyeLookOut 0.5, gaze away; shrug; arms fold (pose) | SHOULD | - |
| A17 | 8b | `sign_end:S09` | Defensive posture releases | Fade out | SHOULD | - |
| A18 | 9 | `emotion_start:EM1` + `sign_start:S06` | **Fear flash**: the armour cracks: eyes wide, inner brows up, stops moving, faster breathing | browInnerUp 0.8, eyeWide L/R 0.5, mouthFrown 0.3; freeze idle sway; breathing rate up | **MUST** | Pause after her line; the words carry it |
| A19 | 10 | `emotion_resolved:EM1` + `sign_end:S06` + `sign_once:S10` | **Relief**: exhale, face softens, small nod | Fade A18 out over 1 s; slow exhale; nod | **MUST** | - |
| A20 | 10 alt | `emotion_missed:EM1` | Fear stays, looks at the student, waits | Hold A18 at 70% | NICE | - |

## Not in the live demo (cases and benchmark only)
| ID | Sign | Animation | Note |
|---|---|---|---|
| A30 | S03 nausea (turn based) | Same animation as A21 | Outside demo mode: from question 6 by timer |
| A31 | S04 noise sensitivity | Wince, eyes shut briefly | On loud student speech |
| A32 | S05 exhaustion (persona exhausted) | Heavy eyelids, slumped, rubs eyes | Second persona |
| A33 | Mr. Miller signs (S01 to S09) | Pain face, fist to chest, sweating, pallor, restless, crossed arms | Male avatar needed; not in the live demo |

## Point_to locations (gesture targets)
| Location | Used by |
|---|---|
| behind left eye | Emma, step 2 |
| left temple | Emma (A11, rubbing) |
| centre of chest | Mr. Miller |
| left arm | Mr. Miller |
| upper belly | spare |

## Test checklist (Builder B)
- [ ] Every MUST plays from its event in the demo sequence, in order, without manual input
- [ ] Face animations do not fight lip sync (upper face only while speaking)
- [ ] A10 is clearly visible from 3 m on a laptop screen (the jury must see the squint)
- [ ] A13 and A19 (relief) are visibly different from idle
- [ ] Every animation start / end appears in the session log
- [ ] Voice only mode: with the avatar off, the `patient_voice_only` lines are used
