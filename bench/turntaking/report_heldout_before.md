# Turn-taking benchmark (live demo matcher)

10 scenarios; right = exactly the expected replies fire, in order. Interruptions (talking while Emma speaks) are not testable offline and not supported: the mic is muted while she talks.

| Behaviour | Right | Share |
|---|---|---|
| thinking aloud | 2 of 3 | 67% |
| topic change | 2 of 3 | 67% |
| pause mid-question | 2 of 3 | 67% |
| backchannel | 1 of 1 | 100% |
| **all** | **7 of 10** | **70%** |
| interruption (barge-in) | not supported | |

## Not right

| Behaviour | Student said | Expected | Emma answered |
|---|---|---|---|
| thinking aloud | Okay. Light, pain, got it. Any medicines you take? | 6 | 1 |
| topic change | Do you take the pill, or, never mind, do you smoke? | 8 | 7 |
| pause mid-question | Because of the zigzag lights, the aura, [pause] the pill raises your risk of a stroke. | 9 (initiative:IN1) | 1, 9 (initiative:IN1) |
