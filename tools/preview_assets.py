from pathlib import Path
from PIL import Image, ImageDraw
import json
ROOT=Path(__file__).resolve().parents[1]
A=ROOT/'public/assets'; O=ROOT/'previews'; O.mkdir(exist_ok=True)
m=json.loads((A/'manifest.json').read_text())['assets']
ids=['crab_brawler','crab_guard','foe_shooter','crab_eclipse']
sheet=Image.new('RGB',(800,800),'#243247'); d=ImageDraw.Draw(sheet)
for n,ident in enumerate(ids):
    if ident not in m: continue
    im=Image.open(A/m[ident]['path']).convert('RGBA'); im.thumbnail((390,390))
    x=(n%2)*400; y=(n//2)*400
    sheet.paste(im,(x,y),im);d.text((x+16,y+375),ident,fill='white')
sheet.save(O/'first_four.png')
allids=list(m)
cols=6; rows=(len(allids)+cols-1)//cols
sheet=Image.new('RGB',(cols*200,rows*190),'#243247');d=ImageDraw.Draw(sheet)
for n,ident in enumerate(allids):
    im=Image.open(A/m[ident]['path']).convert('RGBA');im.thumbnail((190,155))
    x=n%cols*200;y=n//cols*190;sheet.paste(im,(x+(200-im.width)//2,y),im)
    d.text((x+5,y+162),ident,fill='white')
sheet.save(O/'inventory.png')
if 'arena_reef' in m:
    scene=Image.open(A/m['arena_reef']['path']).convert('RGBA')
    def paste(ident,cx,baseline,width):
        if ident not in m:return
        im=Image.open(A/m[ident]['path']).convert('RGBA');scale=width/im.width
        im=im.resize((width,round(im.height*scale)),Image.Resampling.LANCZOS)
        pivot=m[ident].get('pivot',[.5,.82])
        scene.alpha_composite(im,(round(cx-width*.5),round(baseline-im.height*pivot[1])))
    paste('base_ally',135,650,320);paste('base_enemy',1465,650,320)
    for ident,x,w in [('crab_artillery',350,150),('crab_guard',520,170),('crab_brawler',690,150),('foe_runner',870,140),('foe_brute',1040,180),('foe_shooter',1220,150)]:paste(ident,x,650,w)
    scene.convert('RGB').save(O/'battle_mockup.png')
print(str(O))
