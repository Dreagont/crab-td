"""Normalize generated source PNGs and produce the Crab Siege runtime pack."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json, zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'assets'
SOURCE = ROOT / 'art_source'
UNITS = ['crab_brawler','crab_guard','crab_artillery','crab_hexer','crab_eclipse','crab_frost','crab_sand','crab_storm']
ENEMIES = ['foe_runner','foe_shooter','foe_brute','foe_breaker','boss_reef_warden','boss_twin_claw','boss_twin_eye']
P0 = UNITS[:5] + ENEMIES + ['base_ally','base_enemy','arena_reef','lobby_cove']
P1 = UNITS[5:] + ['arena_ruins'] + [u+'_portrait' for u in UNITS] + ['ticket','pearl','skill_eclipse','hit_spark','shield_ring','void_ring']

def build():
    assets = {}
    for item in json.loads((SOURCE/'sources.json').read_text(encoding='utf-8')):
        ident, source, kind = item['id'], Path(item['source']), item['kind']
        if not source.is_absolute(): source = ROOT/source
        im = Image.open(source).convert('RGBA')
        folder = {'unit':'units','enemy':'enemies','base':'bases','scene':'scenes','icon':'icons','fx':'fx'}[kind]
        dest = OUT / folder / (ident+'.png')
        dest.parent.mkdir(parents=True, exist_ok=True)
        size = 768 if kind=='base' else 256 if kind=='icon' else 512
        if kind=='scene':
            im = im.convert('RGB').resize((1600,900), Image.Resampling.LANCZOS)
        else:
            alpha = im.getchannel('A')
            if alpha.getextrema()[0] == 255:
                raise ValueError(f'{ident}: source has no transparency')
            box = alpha.point(lambda a: 255 if a>12 else 0).getbbox()
            if not box: raise ValueError(f'{ident}: empty image')
            crop = im.crop(box)
            baseline = 640 if kind=='base' else 420
            maxw, maxh = (size-64, baseline-40) if kind in ['unit','enemy','base'] else (size-32,size-32)
            ratio = min(maxw/crop.width, maxh/crop.height)
            crop = crop.resize((round(crop.width*ratio),round(crop.height*ratio)),Image.Resampling.LANCZOS)
            im = Image.new('RGBA',(size,size))
            y = baseline-crop.height if kind in ['unit','enemy','base'] else (size-crop.height)//2
            im.alpha_composite(crop, ((size-crop.width)//2,y))
        im.save(dest)
        record = {'path':dest.relative_to(OUT).as_posix(),'kind':kind,'width':im.width,'height':im.height}
        if kind in ['unit','enemy','base']:
            record.update(pivot=[.5,640/768 if kind=='base' else 420/512], facing='left' if kind=='enemy' or ident=='base_enemy' else 'right',animation='idle')
        assets[ident]=record
    for u in UNITS:
        if u not in assets: continue
        # Portraits are explicitly permitted to be cropped from the idle sprites.
        im=Image.open(OUT/assets[u]['path']).convert('RGBA')
        box=im.getchannel('A').getbbox()
        im=im.crop(box)
        # Focus on the forward head and claws rather than repeating a full-body thumbnail.
        im=im.crop((round(im.width*.24),round(im.height*.25),im.width,round(im.height*.93)))
        im.thumbnail((232,232),Image.Resampling.LANCZOS)
        icon=Image.new('RGBA',(256,256)); icon.alpha_composite(im,((256-im.width)//2,(256-im.height)//2))
        dest=OUT/'icons'/f'{u}.png'; dest.parent.mkdir(exist_ok=True); icon.save(dest)
        assets[u+'_portrait']={'path':f'icons/{u}.png','kind':'icon','width':256,'height':256}
    manifest={'schemaVersion':1,'assets':assets}
    paths=[v['path'] for v in assets.values()]
    assert len(paths)==len(set(paths)), 'Duplicate runtime paths'
    for ident,v in assets.items():
        with Image.open(OUT/v['path']) as check:
            assert check.format=='PNG' and check.size==(v['width'],v['height']), ident
            if v['kind']!='scene':
                assert check.mode=='RGBA' and check.getchannel('A').getextrema()[0]==0, ident
                if v['kind'] in ['unit','enemy','base']:
                    box=check.getchannel('A').getbbox()
                    assert box[0]>=31 and box[2]<=check.width-31, (ident,box)
                    assert abs(box[3]-(640 if v['kind']=='base' else 420))<=1,(ident,box)
    (OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
    missing0=[i for i in P0 if i not in assets]; missing1=[i for i in P1 if i not in assets]
    report={'count':len(assets),'missingP0':missing0,'missingP1':missing1}
    (ROOT/'asset_qc.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    readme='''# Crab Siege asset pack\n\nCopy the entire assets/ folder from this ZIP into the web repo public/. Runtime URLs are /assets/<path>. No gameplay or UI code is included.\n\nPNG sprites are idle poses. Units/enemies: 512x512, pivot [0.5,0.8203125], allies face right, enemies face left. Bases: 768x768, baseline 640. Scenes: 1600x900 opaque. Portraits: 256x256 RGBA, derived from unit sprites. FX: 512x512 RGBA. Scale bosses in config; do not derive hitboxes from PNGs. Runtime handles movement, attacks and effects.\n\nGenerated with the built-in image_gen tool. Reference image is excluded. Original source renders and prompts remain in the authoring workspace.\n\n'''
    readme+=f'Assets delivered: {len(assets)}\n\nMissing P0: {", ".join(missing0) or "none"}\n\nMissing P1: {", ".join(missing1) or "none"}\n\nInventory:\n'
    readme+=''.join(f'- {i}: assets/{v["path"]}\n' for i,v in assets.items())
    (ROOT/'ASSET-README.md').write_text(readme,encoding='utf-8')
    with zipfile.ZipFile(ROOT/'crab_siege_asset_pack.zip','w',zipfile.ZIP_DEFLATED) as z:
        z.write(ROOT/'ASSET-README.md','README.md')
        for p in sorted(OUT.rglob('*')):
            if p.is_file(): z.write(p,'assets/'+p.relative_to(OUT).as_posix())
    print(json.dumps(report))

if __name__=='__main__': build()
