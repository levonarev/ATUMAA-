#!/usr/bin/env python3
"""Build the CrazyGames edition into build/crazygames and zip it.

Same game.js and style.css as atumaa.com. Only the page differs: it loads the CrazyGames SDK,
sets the portal flag, and drops everything that points outside the portal (link-preview tags,
the web manifest, the analytics script and its notice). Run from the repository root.
"""
import os, re, shutil, subprocess, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'build', 'crazygames')
ZIP = os.path.join(ROOT, 'build', 'atumaa-crazygames.zip')

html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()

def drop(pattern, count=None):
    global html
    html, n = re.subn(pattern, '', html, flags=re.M)
    assert n >= 1 and (count is None or n == count), (pattern, n)

html = html.replace('<title>Atumaa — play together, wherever you are</title>', '<title>Atumaa — The Seventh Seat</title>')
html = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="Atumaa: The Seventh Seat. Asteroid 1998 KY26 is sending a signal. Answer it with one thumb.">', html, count=1)
drop(r'^<section id="hub"[\s\S]*?^</section>\n', 1)  # the portal copy is the space game alone
drop(r'^<meta property="og:[^>]*>\n')
drop(r'^<meta name="twitter:[^>]*>\n')
drop(r'^<meta name="(apple-)?mobile-web-app[^>]*>\n')
drop(r'^<meta name="apple-mobile-web-app[^>]*>\n|^<link rel="(manifest|apple-touch-icon)"[^>]*>\n')
drop(r'^<script data-goatcounter[^>]*></script>\n?', 1)
drop(r'^\s*<p class="credit note">[^<]*</p>\n', 1)

sdk = ('<script>window.ATUMAA_PORTAL = "crazygames";</script>\n'
       '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n')
assert html.count('<link rel="stylesheet" href="style.css">') == 1
html = html.replace('<link rel="stylesheet" href="style.css">', sdk + '<link rel="stylesheet" href="style.css">')

# nothing in the page may point outside the bundle except the portal's own SDK
outside = [u for u in re.findall(r'(?:src|href)="(https?:)?//[^"]+"', html)]
urls = re.findall(r'(?:src|href)="((?:https?:)?//[^"]+)"', html)
assert urls == ['https://sdk.crazygames.com/crazygames-sdk-v3.js'], urls
assert not re.search(r'(?:src|href)="/', html), 'absolute path in page'

shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(OUT)
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(html)
for f in ['style.css', 'game.js', 'favicon.svg']:
    shutil.copy(os.path.join(ROOT, f), OUT)
# no story pictures: the cards are drawn by the game
# nine tracks at the site's bitrate would pass the 20 MB mark, so the portal copy is encoded lighter
os.makedirs(os.path.join(OUT, 'music'))
# only the tracks the space game plays: the card table has more of its own
used = sorted(set(re.findall(r"'music/([a-z0-9]+\.mp3)'", open(os.path.join(ROOT, 'game.js'), encoding='utf-8').read())))
assert len(used) == 9, used
for f in used:
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(ROOT, 'music', f), '-map_metadata', '-1',
                    '-c:a', 'libmp3lame', '-b:a', '80k', '-ar', '44100', os.path.join(OUT, 'music', f)], check=True)

files, total = 0, 0
with zipfile.ZipFile(ZIP, 'w', zipfile.ZIP_DEFLATED) as z:
    for base, _, names in os.walk(OUT):
        for n in sorted(names):
            p = os.path.join(base, n)
            z.write(p, os.path.relpath(p, OUT))  # index.html sits at the root of the zip
            files += 1
            total += os.path.getsize(p)
print(f'{files} files, {total / 1e6:.1f} MB unpacked, zip {os.path.getsize(ZIP) / 1e6:.1f} MB -> {ZIP}')
assert total <= 20e6, 'over the 20 MB that keeps the game eligible for the mobile home page'
