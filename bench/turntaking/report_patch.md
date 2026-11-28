# Turn-taking benchmark with the matcher patch (2026-11-28 20:47 CET, `patches/matcher_turntaking.patch` on gichbe's fbe875b)

25 scenarios; right = exactly the expected replies fire, in order. Interruptions (talking while Emma speaks) are not testable offline and not supported: the mic is muted while she talks.

| Behaviour | Right | Share |
|---|---|---|
| thinking aloud | 8 of 8 | 100% |
| topic change | 6 of 6 | 100% |
| pause mid-question | 5 of 5 | 100% |
| backchannel | 6 of 6 | 100% |
| **all** | **25 of 25** | **100%** |
| interruption (barge-in) | not supported | |

## Not right

| Behaviour | Student said | Expected | Emma answered |
|---|---|---|---|

Held-out (10 scenarios written after the patch, `heldout.json`): **9 of 10** with the patch (`report_heldout_patch.md`), 7 of 10 without (`report_heldout_before.md`). The remaining case (a pause after "...the zigzag lights, the aura," triggers the light line) only occurs if the light step has not happened yet. Matcher benchmark unchanged (script 9 of 9, 76% right, 3% wrong, off-script 0 of 20).
