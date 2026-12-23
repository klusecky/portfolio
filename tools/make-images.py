"""Rebuilds the light WebP versions of the images used on the site.

Run it after adding a film to src/template.html:  python tools/make-images.py
Needs Pillow. Film thumbnails come from YouTube; the rest from images/.
"""
import io
import os
import re
import urllib.request

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMAGES = os.path.join(ROOT, 'images')
GRADE_STILL = 'f60s08255iA/maxres2'  # the frame that comes apart in the colour scene


def fetch(path):
    try:
        with urllib.request.urlopen('https://i.ytimg.com/vi/' + path + '.jpg') as r:
            return Image.open(io.BytesIO(r.read())).convert('RGB')
    except urllib.error.HTTPError:
        return None


def save(im, width, name, quality=74):
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    out = os.path.join(IMAGES, name)
    im.save(out, 'WEBP', quality=quality, method=6)
    print('%-34s %4dx%-4d %6.1f KB' % (name, im.width, im.height, os.path.getsize(out) / 1024))


def crop169(im):
    h = round(im.width * 9 / 16)
    top = (im.height - h) // 2
    return im.crop((0, top, im.width, top + h)) if top > 0 else im


with open(os.path.join(ROOT, 'src', 'template.html'), encoding='utf-8') as f:
    ids = sorted(set(re.findall(r'data-yt="([\w-]{11})"', f.read())))
os.makedirs(os.path.join(IMAGES, 'films'), exist_ok=True)
for vid in ids:
    im = crop169(fetch(vid + '/maxresdefault') or fetch(vid + '/sddefault') or fetch(vid + '/hqdefault'))
    save(im, 960, 'films/%s-960.webp' % vid)
    save(im, 480, 'films/%s-480.webp' % vid)
    save(im, 220, 'films/%s-220.webp' % vid)

save(fetch(GRADE_STILL), 1280, 'grade-still.webp', 78)

portrait = Image.open(os.path.join(IMAGES, 'portrait2.jpg')).convert('RGB')
pw = round(portrait.height * 4 / 5)  # the page shows it cropped to 4:5
left = (portrait.width - pw) // 2
portrait = portrait.crop((left, 0, left + pw, portrait.height))
save(portrait, 720, 'portrait2-720.webp', 74)
save(portrait, 320, 'portrait2-320.webp', 76)
save(Image.open(os.path.join(IMAGES, 'avatar.jpg')).convert('RGB'), 160, 'avatar-160.webp', 82)
for n in range(1, 5):
    save(Image.open(os.path.join(IMAGES, 'instagram', 'ig%d.jpg' % n)).convert('RGB'), 640, 'instagram/ig%d.webp' % n, 78)
save(Image.open(os.path.join(IMAGES, 'clients', 'ppn.png')).convert('RGBA'), 402, 'clients/ppn.webp', 80)
