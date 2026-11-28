"""Build the live pitch deck (intro, demo, evaluation, tech) as PPTX.

uv run --with python-pptx==1.0.2 python pitch/build_deck.py
"""
import re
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


SCRIPT = Path(__file__).with_name("script.md").read_text()


def section(title):
    """Spoken lines (block quotes) of a script section, for the speaker notes."""
    m = re.search(rf"## {re.escape(title)}\n(.*?)(?=\n## |\Z)", SCRIPT, re.S)
    lines = [l[2:].strip() for l in m.group(1).splitlines() if l.startswith("> ")]
    return " ".join(lines).replace("**", "")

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


# 0 COLD OPEN ----------------------------------------------------------------------------------------
s = slide(RGBColor(0, 0, 0))
text(s, 100, 980, 1720, 40, "cold open: play demo/cold_open.mp4 full screen", size=18, color=RGBColor(0x30, 0x30, 0x30))
notes(s, "COLD OPEN (20 s): play the clip full screen (demo/cold_open.mp4), pause one beat, then: " + section("0. Cold open") + " If the clip is not ready: skip this slide.")

# 1 WHY ------------------------------------------------------------------------------------------------
s = slide()
kicker(s, "VIP · Virtual Interview Patient · Christina Schlegl, MD (neurology) · hackaTUM 2026 · Avelios")
text(s, 100, 190, 1720, 260, [[("Students learn to listen.", WHITE, True)], [("Nobody teaches them to look.", TEAL, True)]], size=96, spacing=1.0)
tiles = [
    ("~80%", TEAL, "of diagnoses come from the history alone", "Hampton, BMJ 1975 · Peterson, West J Med 1992"),
    ("1 in 5", MAGENTA, "emotional clues that doctors respond to (primary care)", "Levinson et al., JAMA 2000"),
    ("Pain. Light. Fear.", GOLD, "The signs students rarely get to practise reading", "Shown live by Emma"),
]
for i, (big, col, label, src) in enumerate(tiles):
    x = 100 + i * 590
    rect(s, x, 560, 550, 400, PANEL, line=LINE)
    rect(s, x, 560, 550, 8, col)
    text(s, x + 40, 610, 480, 140, big, size=88 if len(big) < 8 else 54, color=col, bold=True, spacing=0.95)
    text(s, x + 40, 770, 480, 110, label, size=30, color=WHITE)
    text(s, x + 40, 900, 480, 40, src, size=20, color=MUTED)
notes(s, "WHY (20 s): " + section("1. Why"))

# 2 DEMO -----------------------------------------------------------------------------------------------
s = slide()
kicker(s, "Live demo · 90 seconds")
text(s, 100, 200, 1300, 200, "Meet Emma.", size=150, bold=True)
text(s, 100, 420, 1300, 80, "28 · lawyer · headache · on her last nerve", size=44, color=MUTED)
rect(s, 1540, 200, 280, 90, MAGENTA, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
text(s, 1540, 200, 280, 90, "● LIVE", size=40, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
watch = [("Listen", "speaks like a patient: analogies, no jargon, her own theories"),
         ("Look", "a face that shows what a doctor must recognise"),
         ("Act", "the student notices and acts: the light, the follow-up question"),
         ("Feel", "a sudden moment of fear, and whether the student meets it with empathy")]
for i, (k, v) in enumerate(watch):
    y = 600 + i * 100
    rect(s, 100, y + 12, 10, 56, [TEAL, GOLD, TEAL, MAGENTA][i])
    text(s, 140, y, 1600, 80, [[(k + "   ", WHITE, True), (v, MUTED, False)]], size=38)
notes(s, "DEMO (1:30): " + section("2. Demo") + " Steps: dim -> feel like -> before the headache (she rubs her left temple) -> medication -> pause (nausea) -> sick? -> pill -> smoke -> aura (initiative) -> frightening -> submit the iPad note. Cut first: feel like.")

# 3 EVALUATION (student + patient) -------------------------------------------------------------------
s = slide()
kicker(s, "Evaluation")
text(s, 100, 150, 1720, 110, "What did the student miss? Can you trust the patient?", size=60, bold=True)
text(s, 100, 290, 820, 50, "THE STUDENT", size=24, color=MUTED, bold=True)
params = [("✓", TEAL, "Asked · Noticed", "facts elicited; signs recognised and acted on"),
          ("↕", GOLD, "Prioritised · Invented", "presentation against an expert's; nothing made up"),
          ("★", TEAL, "Initiative", "connects facts, explains a risk unprompted"),
          ("Aa", GOLD, "Plain language", "no unexplained jargon"),
          ("♥", TEAL, "Empathy", "response to emotional moments (NURSE)")]
for i, (ic, col, k, v) in enumerate(params):
    y = 350 + i * 105
    text(s, 100, y, 80, 80, ic, size=42, color=col, bold=True)
    text(s, 190, y, 760, 95, [[(k + "  ", WHITE, True)], [(v, MUTED, False)]], size=28, spacing=1.0)
rect(s, 1000, 290, 820, 360, PANEL, line=LINE)
text(s, 1040, 315, 760, 44, "Emma · my feedback", size=28, bold=True)
card = [("★", TEAL, "Explained the stroke risk of pill + aura"), ("♥", TEAL, "Met her fear with empathy"),
        ("↕", TEAL, "Summary names the stroke risk"), ("✗", MAGENTA, "Red flags not excluded  ·  CRITICAL")]
for i, (ic, col, t) in enumerate(card):
    y = 380 + i * 64
    text(s, 1040, y, 70, 60, ic, size=34, color=col, bold=True)
    text(s, 1120, y + 4, 680, 60, t, size=28, color=WHITE if col != MAGENTA else MAGENTA, bold=(col == MAGENTA))
text(s, 1000, 680, 820, 40, "THE PATIENT  (targets until measured)", size=24, color=MUTED, bold=True)
tiles = [("0", "facts leaked"), ("≤1%", "invented"), ("0", "contradictions"), ("≤1.2 s", "response")]
for i, (v, l) in enumerate(tiles):
    x = 1000 + i * 208
    rect(s, x, 730, 192, 200, PANEL, line=LINE)
    text(s, x + 20, 750, 160, 90, v, size=56, color=TEAL, bold=True)
    text(s, x + 20, 850, 160, 70, l, size=24)
text(s, 100, 960, 1720, 50, "Automated conversations: leading questions, jargon, repeats · judge validated against a physician's labels", size=24, color=MUTED)
notes(s, "EVALUATION (30 s), the Oberarzt asks, the panel answers (stage.html: 4, then one arrow press per question): Did you look? Did you ask? Did you write it down? Thinking ahead? And her fear? Overall? Then the patient: fast enough? In character? Made anything up? Real enough?")

# 4 TECH + CLOSE ------------------------------------------------------------------------------------
s = slide()
kicker(s, "How it works")
boxes = [("Speech in", "medical speech\nrecognition", TEAL), ("Patient engine", "facts released\nonly when asked", GOLD),
         ("Voice + face", "emotion in the voice\npain face from\naction units", MAGENTA), ("Feedback", "asked · noticed ·\nprioritised · empathy", TEAL)]
for i, (k, v, col) in enumerate(boxes):
    x = 100 + i * 445
    rect(s, x, 180, 400, 300, PANEL, line=LINE)
    rect(s, x, 180, 400, 8, col)
    text(s, x + 32, 215, 340, 60, k, size=36, bold=True)
    text(s, x + 32, 290, 340, 180, v.split("\n"), size=28, color=MUTED, spacing=1.2)
    if i < 3:
        text(s, x + 400, 300, 45, 60, "→", size=44, color=MUTED, align=PP_ALIGN.CENTER)
text(s, 100, 600, 1720, 300, [[("A patient who talks like a patient,", WHITE, True)],
                              [("shows what a doctor must see,", TEAL, True)],
                              [("and tells the student what they missed.", WHITE, True)]], size=64, spacing=1.15)
text(s, 100, 960, 1720, 50, "VIP · Virtual Interview Patient · github.com/Schleglti/hackatum-avelios-vip", size=24, color=MUTED)
notes(s, "TECH + CLOSE (20 s): " + section("4. Tech + close"))

out = Path(__file__).with_name("VIP_pitch.pptx")
for sl in prs.slides:
    tf = sl.notes_slide.notes_text_frame
    tf.text = tf.text.replace('**', '')
prs.save(out)
print(out)
