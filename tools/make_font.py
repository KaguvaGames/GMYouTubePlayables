"""Bakes the demo's font fnt_ui (40 pixels high, Latin letters) from Google's Noto Sans (SIL Open Font License).
    python tools/make_font.py <NotoSans[wdth,wght].ttf>     from https://github.com/google/fonts/tree/main/ofl/notosans
then python tools/gen_project.py. Needs Pillow."""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME, PX, ASC, HEIGHT, SIDE = "fnt_ui", 40, 42, 54, 1024
font = ImageFont.truetype(sys.argv[1], PX)
font.set_variation_by_axes([600 if a["name"] in (b"Weight", "Weight") else a["default"] for a in font.get_variation_axes()])
im = Image.new("L", (SIDE, SIDE), 0); x = y = 2; rows = []
for c in list(range(32, 127)) + list(range(0xa0, 0x180)) + [0x2013, 0x2019, 0x2026, 0x20ac]:
    ch = chr(c); l, _, r, _ = font.getbbox(ch, anchor="ls"); w = max(1, r - l)
    if x + w + 3 > SIDE: x, y = 2, y + HEIGHT + 2
    ImageDraw.Draw(im).text((x - l, y + ASC), ch, font=font, fill=255, anchor="ls")
    rows.append('    "%d":{"character":%d,"h":%d,"offset":%d,"shift":%d,"w":%d,"x":%d,"y":%d,},' % (c, c, HEIGHT, l, round(font.getlength(ch)), w, x, y))
    x += w + 3
im = im.crop((0, 0, SIDE, y + HEIGHT + 2)); out = Image.new("LA", im.size, (255, 0)); out.putalpha(im)
d = os.path.join(glob.glob(os.path.join(ROOT, "source", "*_gml"))[0], "fonts", NAME); os.makedirs(d, exist_ok=True)
out.convert("RGBA").save(os.path.join(d, NAME + ".png"), optimize=True)
open(os.path.join(d, NAME + ".yy"), "w", newline="\n").write('''{
  "$GMFont":"",
  "%%Name":"%s",
  "AntiAlias":1,
  "applyKerning":0,
  "ascender":%d,
  "ascenderOffset":0,
  "bold":false,
  "canGenerateBitmap":false,
  "charset":0,
  "first":0,
  "fontName":"Noto Sans",
  "glyphOperations":0,
  "glyphs":{
%s
  },
  "hinting":0,
  "includeTTF":false,
  "interpreter":0,
  "italic":false,
  "kerningPairs":[],
  "last":0,
  "lineHeight":%d,
  "maintainGms1Font":false,
  "name":"%s",
  "parent":{"name":"Demo","path":"folders/Demo.yy",},
  "pointRounding":0,
  "ranges":[{"lower":32,"upper":8364,},],
  "regenerateBitmap":false,
  "resourceType":"GMFont",
  "resourceVersion":"2.0",
  "sampleText":"abcdef ABCDEF 0123456789",
  "sdfSpread":8,
  "size":%.1f,
  "styleName":"SemiBold",
  "textureGroupId":{"name":"Default","path":"texturegroups/Default",},
  "TTFName":"",
  "usesSDF":false,
}''' % (NAME, ASC, "\n".join(rows), HEIGHT, NAME, PX * .75))
print(len(rows), im.size)
