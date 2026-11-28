"""Flat nurse-cap logo in AMI colours (drawn, no third-party art). python3 logo/make_logo.py"""
from PIL import Image, ImageDraw

S = 4  # supersampling
def bez(p0, p1, p2, n=40):
    return [((1-t)**2*p0[0]+2*(1-t)*t*p1[0]+t*t*p2[0], (1-t)**2*p0[1]+2*(1-t)*t*p1[1]+t*t*p2[1]) for t in (i/n for i in range(n+1))]

def cap(bg):
    W = 1024 * S
    im = Image.new("RGBA", (W, W), bg)
    def sc(pts): return [(x * S, y * S) for x, y in pts]
    light, dark = (66, 98, 200), (45, 77, 171)
    cream, cream2 = (243, 239, 230), (226, 221, 210)
    crown = [(262, 500)] + bez((262, 330), (512, 230), (762, 330)) + [(762, 500)]
    body = bez((178, 545), (512, 430), (846, 545)) + [(800, 740)] + bez((790, 760), (512, 745), (234, 760))[::-1][::-1] + [(224, 740)]
    body = bez((178, 545), (512, 430), (846, 545)) + [(806, 735)] + bez((786, 768), (512, 752), (238, 768)) + [(218, 735)]
    top = bez((165, 520), (512, 375), (859, 520)); bot = bez((180, 580), (512, 440), (844, 580))
    band = top + bot[::-1]
    for poly, l, d in ((crown, light, dark), (body, light, dark), (band, cream, cream2)):
        for col, keep in ((l, lambda x: x <= 512), (d, lambda x: x > 512)):
            layer = Image.new("L", (W, W), 0)
            ImageDraw.Draw(layer).polygon(sc(poly), fill=255)
            half = Image.new("L", (W, W), 0)
            ImageDraw.Draw(half).rectangle([0 if keep(0) else 512 * S, 0, 512 * S if keep(0) else W, W], fill=255)
            from PIL import ImageChops
            im.paste(col, (0, 0), ImageChops.multiply(layer, half))
    d = ImageDraw.Draw(im)
    d.rectangle(sc([(436, 610), (588, 678)]), fill=cream2)   # cross arms
    d.rectangle(sc([(478, 568), (546, 720)]), fill=cream)    # cross stem
    return im.resize((1024, 1024), Image.LANCZOS)

cap((234, 240, 251, 255)).convert("RGB").save("Anamnese/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png")
cap((0, 0, 0, 0)).save("Anamnese/Resources/Assets.xcassets/Logo.imageset/Logo.png")
cap((234, 240, 251, 255)).convert("RGB").save("logo/ami-icon-1024.png")
