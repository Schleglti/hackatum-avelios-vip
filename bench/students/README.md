# Scripted students (student benchmark, planted errors)

Each file: the student's turns (played against the real patient in text mode), the student's case presentation, and the
**planted errors** with the label the feedback must produce. `excellent` has no planted errors (everything must come out
as ok; any flag is a false alarm). Draft by Claude, Christina to review.

Labels: `failed_to_ask` (fact never elicited), `failed_to_notice` (sign shown, not addressed or reported),
`failed_to_prioritise` (elicited but missing, ranked low or a distractor named as the cause), `invented` (reported but never
elicited or shown), `missed_emotion` (terminator response to an empathic opportunity), `communication` (closing, safety
netting, judgmental tone). `ref` points to fact, sign, presentation or emotion IDs in the case file.

Note: patient answers vary between runs; the planted errors do not, because they come from what the student does or skips.
