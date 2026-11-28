# Turn-taking benchmark (live demo matcher)

25 scenarios; right = exactly the expected replies fire, in order. Interruptions (talking while Emma speaks) are not testable offline and not supported: the mic is muted while she talks.

| Behaviour | Right | Share |
|---|---|---|
| thinking aloud | 7 of 8 | 88% |
| topic change | 5 of 6 | 83% |
| pause mid-question | 4 of 5 | 80% |
| backchannel | 6 of 6 | 100% |
| **all** | **22 of 25** | **88%** |
| interruption (barge-in) | not supported | |

## Not right

| Behaviour | Student said | Expected | Emma answered |
|---|---|---|---|
| thinking aloud | So you said zigzag lights, twenty minutes, got it. And do you smoke? | 8 | 1 |
| topic change | How many cigarettes... sorry, are you on the pill? | 7 | 8 |
| pause mid-question | Any contraception, [pause] like the pill? | 7 | 7, 9 (initiative:IN1) |

## Interpretation (2026-11-28 20:13 CET, gichbe's branch fbe875b)
- **Backchannels never trigger Emma** (6 of 6): "Mhm", "Okay, okay", "Let me think" stay unanswered, as they should.
- **Echo:** repeating her words ("you said zigzag lights") triggers an old topic (the light). Fix: ignore trigger words that
  repeat what Emma just said, or prefer the last clause.
- **Self-repair:** after "sorry" / "actually" / "no wait" the question that follows should count, not the one before.
- **Pause after a question:** the continuation after a pause ("like the pill?") triggered the next line (stroke risk). Fix: lines
  that share a signal word with the previous line (pill: steps 7 and 9) need two signal words, and a short continuation right
  after a reply is not a new question.
- **Interruptions (barge-in) are not supported:** the microphone is muted while Emma talks.
