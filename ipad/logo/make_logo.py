"""AMI app icon: flat nurse cap (own drawing) on the website's navy. python3 logo/make_logo.py"""
from PIL import Image, ImageDraw, ImageChops, ImageFilter

S = 4096                      # drawn large, scaled down: smooth edges
U = S / 1024                  # design units are 1024 px
def P(pts): return [(x * U, y * U) for x, y in pts]
def bez(p0, p1, p2, n=80): return [((1-t)**2*p0[0] + 2*(1-t)*t*p1[0] + t*t*p2[0], (1-t)**2*p0[1] + 2*(1-t)*t*p1[1] + t*t*p2[1]) for t in (i/n for i in range(n+1))]
def mask(pts):
    m = Image.new("L", (S, S), 0); ImageDraw.Draw(m).polygon(P(pts), fill=255); return m
def fill(img, m, col): img.paste(col, (0, 0), m)

# background: the website's navy, lighter towards the bottom right
bg = Image.new("RGB", (S, S)); d = ImageDraw.Draw(bg)
for y in range(S):
    t = y / S; d.line([(0, y), (S, y)], fill=(int(2 + 6*t), int(11 + 11*t), int(48 + 32*t)))
img = bg.copy()

# the cap, centred, about 78% of the width
crown = bez((250, 470), (250, 250), (512, 250)) + bez((512, 250), (774, 250), (774, 470))[1:] + [(774, 520), (250, 520)]
body = bez((150, 500), (512, 380), (874, 500)) + [(820, 760)] + bez((820, 760), (512, 800), (204, 760))[1:]
band = bez((140, 470), (512, 330), (884, 470)) + bez((870, 560), (512, 420), (154, 560))
light, dark = (66, 108, 255), (42, 82, 226)
cream, cream2 = (246, 243, 236), (226, 222, 212)
half = Image.new("L", (S, S), 0); ImageDraw.Draw(half).rectangle([S // 2, 0, S, S], fill=255)
for poly, a, b in ((crown, light, dark), (body, light, dark), (band, cream, cream2)):
    m = mask(poly); fill(img, ImageChops.subtract(m, half), a); fill(img, ImageChops.multiply(m, half), b)
# the cross, rounded
cross = Image.new("L", (S, S), 0); c = ImageDraw.Draw(cross); r = int(14 * U)
c.rounded_rectangle([462*U, 560*U, 562*U, 740*U], r, fill=255); c.rounded_rectangle([422*U, 600*U, 602*U, 700*U], r, fill=255)
fill(img, cross, (255, 255, 255))
# soft shadow under the cap
sh = mask(body).filter(ImageFilter.GaussianBlur(40 * U)); img = Image.composite(img, Image.blend(img, bg, 0.0), sh.point(lambda v: 255))

icon = img.resize((1024, 1024), Image.LANCZOS)
icon.save("Anamnese/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png")
icon.save("logo/ami-icon-1024.png")
