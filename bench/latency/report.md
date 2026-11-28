# Latency benchmark (live demo)

2 live runs, 19 replies. End of the student's speech → start of Emma's voice (`frontend/demo_metrics.mjs`).

| Measure | Result | Target | |
|---|---|---|---|
| Median | **0.98 s** | ≤ 0.9 s | ✗ |
| 90th percentile | 1.97 s | ≤ 2.0 s | ✓ |
| Maximum | 2.32 s | ≤ 3.0 s | ✓ |
| Replies under the stage line | 12 of 19 | ≤ 1.2 s | |
| System part (median, acted pauses removed) | 0.62 s | | |
| Replies with an acted pause | 9 | (designed hesitation, e.g. before "...The pill") | |

## Per run

| Run | Replies | Median | 90th pct | Max |
|---|---|---|---|---|
| run1.json | 10 | 1.00 s | 2.12 s | 2.32 s |
| run2.json | 9 | 0.94 s | 1.50 s | 1.72 s |

## Slowest replies

| Run | Turn | Latency | System | Acted | End of speech from |
|---|---|---|---|---|---|
| run1.json | did anything happen before the headache? | 1.74 s | 1.74 | 0 | mic level |
| run1.json | you look a bit sick. are you nauseous? | 2.32 s | 1.72 | 0.6 | mic level |
| run1.json | any contraception, like the pill? | 2.10 s | 1.45 | 0.65 | mic level |
| run1.json | do you smoke? roughly how many a day, no | 1.94 s | 1.14 | 0.8 | mic level |
| run2.json | what does the pain feel like? | 1.72 s | 1.72 | 0 | mic level |
| run2.json | who i see anything prior to the pain any | 1.45 s | 1.45 | 0 | mic level |
| run2.json | do you take any medication? | 1.27 s | 1.27 | 0 | mic level |

## Interpretation (2026-11-28 20:07 CET)
- **System part is fast: median 0.62 s.** About a third of the total is hesitation Emma acts on purpose (0.35 to 0.8 s before
  "...The pill", the smoking answer, the nausea answer): realism, not delay.
- **Slow outliers are system delay** (1.3 to 1.7 s on the pain, "before the headache", medication, nausea and pill questions):
  most likely end-of-turn detection waiting for the full silence when a scripted line is not recognised as complete early.
- **Two measurement glitches** (step 2 and step 6 in run 1: 0.02 and 0.03 s; end of speech registered late from the microphone
  level). Without them: median 1.02 s, 17 replies.
- **Limits:** 2 runs, 19 replies, one speaker (Christina), one room, gichbe's branch `feature/sitting-patient-anims`.
