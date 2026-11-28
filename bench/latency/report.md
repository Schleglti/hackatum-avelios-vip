# Latency benchmark (live demo)

2 live runs, 19 replies. End of the student's speech → start of Emma's voice (`frontend/demo_metrics.mjs`).

| Measure | Result | Target | |
|---|---|---|---|
| **System delay, median** (the latency number) | **0.62 s** | ≤ 0.9 s | ✓ |
| System delay, 90th percentile | 1.72 s | ≤ 2.0 s | ✓ |
| Response time incl. acted hesitation, median | 0.98 s | (realism, see below) | |
| Response time, 90th percentile | 1.97 s | ≤ 2.0 s | ✓ |
| Response time, maximum | 2.32 s | ≤ 3.0 s | ✓ |
| Replies under the stage line | 12 of 19 | ≤ 1.2 s | |
| Replies with an acted pause | 9 | (designed hesitation, e.g. before "...The pill") | |

## Per run

| Run | Replies | Median | 90th pct | Max |
|---|---|---|---|---|
| run1.json | 10 | 1.00 s | 2.12 s | 2.32 s |
| run2.json | 9 | 0.94 s | 1.50 s | 1.72 s |

## Hesitation acted on purpose (realism, not delay)

Reported apart from the system delay. Check: only on lines where the case makes her reluctant or relieved, about 0.3 to 1 s.

| Line | Replies | Hesitation | In range 0.3 to 1.0 s |
|---|---|---|---|
| step1 | 2 | 0.35 s | ✓ |
| step10 | 1 | 0.40 s | ✓ |
| step6.5 | 2 | 0.60 s | ✓ |
| step7 | 2 | 0.65 s | ✓ |
| step8 | 2 | 0.80 s | ✓ |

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

## Interpretation (2026-11-28 20:09 CET)
- **The latency number is the system delay: median 0.62 s, 90th percentile 1.72 s** (target ≤ 0.9 s / ≤ 2.0 s: met).
- **Hesitation is realism, not lag.** Emma pauses 0.35 to 0.8 s only on lines where the case makes her reluctant (nausea, the pill,
  smoking) or relieved; all within 0.3 to 1.0 s. In real conversation, gaps of 700 ms or more go more often with dispreferred
  answers such as reluctance or admissions (Kendrick & Torreira, *Discourse Processes* 2015).
- **Slow outliers are system delay** (1.3 to 1.7 s on single turns): most likely end-of-turn detection waiting the full silence.
- **Two measurement glitches** (0.02 and 0.03 s in run 1: end of speech registered late from the microphone level).
- **Limits:** 2 runs, 19 replies, one speaker (Christina), one room.
