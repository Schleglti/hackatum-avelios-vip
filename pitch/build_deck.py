"""Build the live pitch deck (intro, demo, evaluation, tech) as PPTX.

uv run --with python-pptx==1.0.2 python pitch/build_deck.py
"""
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Emu, Pt

NAVY = RGBColor(0x0B, 0x13, 0x24)
PANEL = RGBColor(0x13, 0x20, 0x3A)
LINE = RGBColor(0x24, 0x36, 0x5A)
WHITE = RGBColor(0xF2, 0xF6, 0xFC)
MUTED = RGBColor(0x9F, 0xB2, 0xCF)
TEAL = RGBColor(0x14, 0xC8, 0xA0)
MAGENTA = RGBColor(0xE0, 0x40, 0x8A)
GOLD = RGBColor(0xF0, 0xB4, 0x29)
FONT = "Inter"

W, H = 12192000, 6858000
PX = W / 1920
px = lambda v: Emu(int(v * PX))

prs = Presentation()
prs.slide_width, prs.slide_height = W, H
BLANK = prs.slide_layouts[6]


def slide(bg=NAVY):
    s = prs.slides.add_slide(BLANK)
    s.background.fill.solid()
    s.background.fill.fore_color.rgb = bg
    return s


def rect(s, x, y, w, h, color, line=None, shape=MSO_SHAPE.RECTANGLE):
    r = s.shapes.add_shape(shape, px(x), px(y), px(w), px(h))
    r.fill.solid()
    r.fill.fore_color.rgb = color
    if line:
        r.line.color.rgb = line
        r.line.width = Pt(1)
    else:
        r.line.fill.background()
    r.shadow.inherit = False
    return r


def text(s, x, y, w, h, lines, size=28, color=WHITE, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, spacing=1.05):
    """lines: str or list; each line str or list of (text, color, bold) runs."""
    tb = s.shapes.add_textbox(px(x), px(y), px(w), px(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    for i, line in enumerate(lines if isinstance(lines, list) else [lines]):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.line_spacing = spacing
        for t, c, b in (line if isinstance(line, list) else [(line, color, bold)]):
            r = p.add_run()
            r.text = t
            r.font.name = FONT
            r.font.size = Pt(size * 0.5)
            r.font.color.rgb = c
            r.font.bold = b
    return tb


def kicker(s, label):
    text(s, 100, 70, 1200, 40, label.upper(), size=22, color=MUTED, bold=True)
    rect(s, 100, 120, 64, 6, TEAL)


def notes(s, t):
    s.notes_slide.notes_text_frame.text = t


# 1 WHY ------------------------------------------------------------------------------------------------
s = slide()
kicker(s, "VIP · Virtual Interview Patient · hackaTUM 2026 · Avelios")
text(s, 100, 190, 1720, 260, [[("Students learn to listen.", WHITE, True)], [("Nobody teaches them to look.", TEAL, True)]], size=96, spacing=1.0)
tiles = [
    ("~80%", TEAL, "of diagnoses come from the history alone", "Hampton, BMJ 1975 · Peterson, West J Med 1992"),
    ("1 in 5", MAGENTA, "emotional clues that doctors respond to (primary care)", "Levinson et al., JAMA 2000"),
    ("Pallor. Sweat. Pain.", GOLD, "Actors cannot fake the signs students must learn to read", "Standardized patient literature"),
]
for i, (big, col, label, src) in enumerate(tiles):
    x = 100 + i * 590
    rect(s, x, 560, 550, 400, PANEL, line=LINE)
    rect(s, x, 560, 550, 8, col)
    text(s, x + 40, 610, 480, 140, big, size=88 if len(big) < 8 else 54, color=col, bold=True, spacing=0.95)
    text(s, x + 40, 770, 480, 110, label, size=30, color=WHITE)
    text(s, x + 40, 900, 480, 40, src, size=20, color=MUTED)
notes(s, "30 s. Open with the gap: history taking is most of diagnosis (Hampton 82.5%, Peterson 76%, outpatient studies). "
         "Patients give emotional clues in about half of visits; physicians responded positively to only 21% in primary care "
         "(38% in surgery, Levinson 2000). Actors cannot simulate abnormal findings like pallor or sweating. "
         "Do NOT quote Mehrabian's 55% or a pain underestimation percentage.")

# 2 DEMO -----------------------------------------------------------------------------------------------
s = slide()
kicker(s, "Live demo · 90 seconds")
text(s, 100, 200, 1300, 200, "Meet Emma.", size=150, bold=True)
text(s, 100, 420, 1300, 80, "28 · junior lawyer · headache · on her last nerve", size=44, color=MUTED)
rect(s, 1540, 200, 280, 90, MAGENTA, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
text(s, 1540, 200, 280, 90, "● LIVE", size=40, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
watch = [("Listen", "speaks like a patient: analogies, no jargon, her own theories"),
         ("Look", "a face that shows what a doctor must see"),
         ("Act", "what the student says changes her: dim the light"),
         ("Feel", "a moment of fear, and whether the student meets it with empathy")]
for i, (k, v) in enumerate(watch):
    y = 600 + i * 100
    rect(s, 100, y + 12, 10, 56, [TEAL, GOLD, TEAL, MAGENTA][i])
    text(s, 140, y, 1600, 80, [[(k + "   ", WHITE, True), (v, MUTED, False)]], size=38)
notes(s, "Switch to the live app. Run demo/demo_lines.toml: opening (lights) -> dim the light -> what does it feel like -> "
         "before the headache -> what caused it -> medication -> smoke -> stroke in the family (fear) -> empathic answer -> "
         "optional nausea. About 90 s. Then present the case in two sentences, leaving out the stroke risk on purpose.")

# 3 STUDENT EVALUATION ---------------------------------------------------------------------------------
s = slide()
kicker(s, "Evaluation · the student")
text(s, 100, 160, 1720, 120, "What did the student miss?", size=80, bold=True)
params = [("✓", TEAL, "Asked", "which facts of the case were elicited"),
          ("👁", MAGENTA, "Noticed", "clinical signs shown, acted on or reported"),
          ("↕", GOLD, "Prioritised", "the case presentation, against an expert's priorities"),
          ("✱", MAGENTA, "Invented", "anything reported that was never said or shown"),
          ("♥", TEAL, "Empathy", "response to emotional moments (NURSE)")]
for i, (ic, col, k, v) in enumerate(params):
    y = 330 + i * 120
    text(s, 100, y, 70, 80, ic, size=48, color=col, bold=True)
    text(s, 190, y, 860, 100, [[(k + "  ", WHITE, True)], [(v, MUTED, False)]], size=32, spacing=1.0)
rect(s, 1100, 330, 720, 580, PANEL, line=LINE)
text(s, 1140, 360, 660, 50, "Emma · case presentation", size=30, bold=True)
card = [("✓", TEAL, "Noticed light sensitivity: dimmed the light"),
        ("♥", TEAL, "Met her fear of a stroke with empathy"),
        ("↕", GOLD, "Missed: pill + aura + smoking = stroke risk"),
        ("", MAGENTA, "critical")]
for i, (ic, col, t) in enumerate(card[:3]):
    y = 450 + i * 130
    rect(s, 1140, y - 16, 640, 1, LINE)
    text(s, 1140, y, 60, 70, ic, size=44, color=col, bold=True)
    text(s, 1210, y, 560, 110, t, size=30, color=WHITE)
rect(s, 1210, 815, 150, 46, MAGENTA, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
text(s, 1210, 815, 150, 46, "CRITICAL", size=22, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
text(s, 100, 960, 1720, 50, "Asking is not enough: we separate failing to ask, failing to notice and failing to prioritise.", size=28, color=MUTED)
notes(s, "30 s. Show the real feedback screen if it runs (web/hud/report.html?case=migraine); this slide is the fallback. "
         "Message: empathic, asked the right questions, and still missed what they mean together.")

# 4 PATIENT EVALUATION ---------------------------------------------------------------------------------
s = slide()
kicker(s, "Evaluation · the patient")
text(s, 100, 160, 1720, 120, "Can you trust the patient?", size=80, bold=True)
tiles = [("0", "hidden facts leaked before asked"), ("≤ 1 %", "invented turns"),
         ("0", "contradicted numbers"), ("≤ 1.2 s", "median response time")]
for i, (v, l) in enumerate(tiles):
    x = 100 + i * 440
    rect(s, x, 340, 410, 330, PANEL, line=LINE)
    text(s, x + 36, 380, 350, 130, v, size=80, color=TEAL, bold=True)
    text(s, x + 36, 530, 350, 110, l, size=30)
text(s, 100, 700, 1720, 50, "TARGETS · replace with measured results", size=22, color=GOLD, bold=True)
text(s, 100, 760, 1720, 220, [
    "Automated conversations per persona: leading questions, jargon, rephrased repeats, out of scope questions",
    "LLM judge validated against a physician's labels · realism rated by clinicians (target ≥ 7/10; AgentClinic 6.7)",
    "Fact gating: hidden facts never reach the language model before the student asks"], size=28, color=MUTED, spacing=1.3)
notes(s, "20 s. Replace targets with measured numbers from bench results (web/hud/data/results.json). "
         "Only verified literature comparisons (docs/references.md).")

# 5 TECH -----------------------------------------------------------------------------------------------
s = slide()
kicker(s, "Tech specs")
text(s, 100, 160, 1720, 120, "How it works", size=80, bold=True)
boxes = [("Speech in", "ElevenLabs agent\nScribe v3 Live Medical\nturn taking, interruptions", TEAL),
         ("Patient engine", "case file → router\nfacts released only when asked\nstate + memory", GOLD),
         ("Language model", "persona, lay language\nno invented facts", TEAL),
         ("Voice + face", "designed voice, emotion\nTalkingHead avatar\npain face from action units", MAGENTA)]
for i, (k, v, col) in enumerate(boxes):
    x = 100 + i * 445
    rect(s, x, 330, 400, 330, PANEL, line=LINE)
    rect(s, x, 330, 400, 8, col)
    text(s, x + 32, 370, 340, 60, k, size=36, bold=True)
    text(s, x + 32, 450, 340, 200, v.split("\n"), size=26, color=MUTED, spacing=1.25)
    if i < 3:
        text(s, x + 400, 460, 45, 60, "→", size=44, color=MUTED, align=PP_ALIGN.CENTER)
rect(s, 100, 720, 1720, 200, PANEL, line=LINE)
text(s, 140, 750, 1640, 150, [[("Evaluation  ", WHITE, True), ("transcript + signs log + presentation  →  asked · noticed · prioritised · invented · empathy", MUTED, False)],
                              [("Cases  ", WHITE, True), ("one file per patient: facts, disclosure rules, signs over time, emotions, six personality traits", MUTED, False)]],
     size=30, spacing=1.6)
notes(s, "15 s. One sentence per box. Do not read the stack.")

# 6 CLOSE ----------------------------------------------------------------------------------------------
s = slide()
text(s, 100, 300, 1720, 400, [[("A patient who talks like a patient,", WHITE, True)],
                              [("shows what a doctor must see,", TEAL, True)],
                              [("and tells the student what they missed.", WHITE, True)]], size=76, spacing=1.15)
text(s, 100, 820, 1720, 60, "VIP · Virtual Interview Patient · github.com/Schleglti/hackatum-avelios-vip", size=28, color=MUTED)
notes(s, "10 s. Say it, then stop.")

out = Path(__file__).with_name("VIP_pitch.pptx")
prs.save(out)
print(out)
