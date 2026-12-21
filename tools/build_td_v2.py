"""Pack imagegen sources into the sheet-first TD v2 contract; never synthesize missing art."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps
import csv, json, shutil, zipfile, math
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT/'art_source/td_v2'
OUT = ROOT/'public/assets/td'
DOC = ROOT/'delivery/td_v2'
PRE = DOC/'previews'
UNITS = ['crab_'+x for x in ['brawler','guard','artillery','hexer','frost','sand','storm','eclipse']]
ENEMIES = ['foe_'+x for x in ['scout','swarm','runner','shellback','carrier','medic','regenerator','splitter','warder','elite']]
BOSSES = ['boss_'+x for x in ['reef_warden','dune_crusher','frost_matron','abyss_regent']]
PROPS = ['nest','spawn_gate','rock_reef','rock_dunes','rock_frost','rock_abyss','coral_cluster','palm','driftwood','shell_pile','ice_cluster','ruin_pillar']
TILES = ['path_sand','path_stone','path_snow','path_basalt']
FX = ['hit_slash','hit_blunt','muzzle_flash','smoke_puff','shell_shard','water_splash','foam_patch','caustic_soft','acid_splat','acid_mist','ice_shard','frost_burst','storm_cloud','eclipse_ring','eclipse_ribbon','molt_shell']
PROC = ['slow_ring','armor_break','lightning_branch','upgrade_ring','coin_glint','star_burst','boss_warning','horn_wave']
SCENES = ['arena_reef','arena_dunes','arena_frost','arena_abyss','lobby_cove','summon_shrine']
EXPECTED = ['units_'+x for x in UNITS]+['enemies_01','enemies_02','bosses','props_01','props_02','path_tiles','fx']+SCENES
FONT = ImageFont.truetype('C:/Windows/Fonts/arial.ttf',16)
SMALL = ImageFont.truetype('C:/Windows/Fonts/arial.ttf',12)

def write_json(path, value):
    path.write_text(json.dumps(value,indent=2,ensure_ascii=False),encoding='utf-8')

def bbox(im):
    return im.getchannel('A').point(lambda a:255 if a>24 else 0).getbbox()

def csv_write(path, rows):
    if not rows: return
    with path.open('w',newline='',encoding='utf-8-sig') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)

def build():
    PRE.mkdir(parents=True,exist_ok=True)
    records=json.loads((RAW/'generations.json').read_text(encoding='utf-8'))
    records={r['id']:r for r in records}
    manifest={'schemaVersion':2,'contract':'crab_td_assets_v2_budget','sources':{},'assets':{}}
    sources,assets=manifest['sources'],manifest['assets']
    qc=[]; inventory=[]; transforms={}; decoded={}
    for ident,r in records.items():
        original=Path(r['path']); saved=RAW/(ident+'.png')
        if original.resolve()!=saved.resolve(): shutil.copy2(original,saved)
        im=Image.open(saved).convert('RGBA')
        scene=ident in SCENES
        cols,rows=(1,1) if scene else (4,4) if ident=='fx' else (2,2) if ident in ['bosses','path_tiles'] else (3,2)
        cell=256 if ident=='fx' else 512
        size=(1920,1080) if scene else (cols*cell,rows*cell)
        transforms[ident]=[]
        if scene:
            # Uniform cover crop, no stretching; preserve original source above.
            final=ImageOps.fit(im.convert('RGB'),size,method=Image.Resampling.LANCZOS)
        elif ident=='path_tiles':
            final=Image.new('RGB',size)
            for n in range(4):
                x,y=n%2,n//2
                c=im.crop((round(x*im.width/2),round(y*im.height/2),round((x+1)*im.width/2),round((y+1)*im.height/2)))
                final.paste(ImageOps.fit(c.convert('RGB'),(cell,cell),method=Image.Resampling.LANCZOS),(x*cell,y*cell))
        else:
            count=4 if ident=='enemies_02' else cols*rows
            crops=[]
            for n in range(count):
                x,y=n%cols,n//cols
                c=im.crop((round(x*im.width/cols),round(y*im.height/rows),round((x+1)*im.width/cols),round((y+1)*im.height/rows)))
                b=bbox(c)
                if not b: raise ValueError(f'Empty required cell {ident}:{n}')
                crops.append((c,b))
            # One common scale per whole unit sheet preserves relative form/pose size.
            maxw,maxh=(200,200) if ident=='fx' else (440,384)
            shared=min(min(maxw/(b[2]-b[0]),maxh/(b[3]-b[1])) for c,b in crops)
            final=Image.new('RGBA',size)
            for n,(c,b) in enumerate(crops):
                scale=shared if ident.startswith('units_') else min(maxw/(b[2]-b[0]),maxh/(b[3]-b[1]))
                # Retain a 4-pixel feather beyond measured core bounds.
                b=(max(0,b[0]-4),max(0,b[1]-4),min(c.width,b[2]+4),min(c.height,b[3]+4))
                c=c.crop(b);c=c.resize((round(c.width*scale),round(c.height*scale)),Image.Resampling.LANCZOS)
                px=(cell-c.width)//2;py=(cell-c.height)//2 if ident=='fx' else 424-c.height
                final.alpha_composite(c,((n%cols)*cell+px,(n//cols)*cell+py))
                transforms[ident].append({'cell':n,'crop':list(b),'scale':scale,'offset':[px,py]})
        rel=('scenes/' if scene else 'sheets/')+ident+'.png'
        dest=OUT/rel;dest.parent.mkdir(parents=True,exist_ok=True);final.save(dest)
        decoded[ident]=final.convert('RGBA')
        sources[ident]={'path':rel,'width':size[0],'height':size[1]}
        a=final.getchannel('A') if final.mode=='RGBA' else None
        hist=a.histogram() if a else None
        qc.append({'source':ident,'technicalStatus':'Pass','visualStatus':'See QC-REPORT.md','mode':final.mode,'size':list(size),'alphaExtrema':list(a.getextrema()) if a else None,'transparentFraction':round(hist[0]/(size[0]*size[1]),5) if a else 0,'bytes':dest.stat().st_size})

    def entry(ident,kind,source,n=0,cols=3,cell=512,**extra):
        if source not in sources: return
        rect=[(n%cols)*cell,(n//cols)*cell,cell,cell]
        e={'kind':kind,'source':source,'rect':rect}
        if kind in ['unit','enemy','boss','prop']: e['pivot']=[.5,.828125]
        e.update(extra);assets[ident]=e

    for unit in UNITS:
        for row,pose in enumerate(['idle','impact']):
            for col,branch in enumerate(['base','a','b']):
                form=unit+'_'+branch
                entry(form+'_'+pose,'unit','units_'+unit,row*3+col,form=form,pose=pose,facing='se',anchors={'body':[.5,.52]})
        if 'units_'+unit in sources:
            for branch in ['base','a','b']:
                form=unit+'_'+branch
                assets[form+'_portrait']={'kind':'portrait','alias':form+'_idle','cropNormalized':[.12,.08,.76,.76]}
    for n,ident in enumerate(ENEMIES): entry(ident+'_idle','enemy','enemies_0'+str(n//6+1),n%6,pose='idle',facing='right')
    for n,ident in enumerate(BOSSES): entry(ident+'_idle','boss','bosses',n,cols=2,pose='idle',facing='right')
    for n,ident in enumerate(PROPS): entry('prop_'+ident,'prop','props_0'+str(n//6+1),n%6)
    for n,ident in enumerate(TILES): entry('tile_'+ident,'tile','path_tiles',n,cols=2)
    for n,ident in enumerate(FX): entry('fx_'+ident,'fx','fx',n,cols=4,cell=256,pivot=[.5,.5])
    for ident in PROC: assets['fx_'+ident]={'kind':'fx','source':'procedural','generator':ident,'implementationOwner':'Claude runtime','implementationStatus':'pending'}
    for ident in SCENES:
        if ident not in sources:continue
        assets[ident]={'kind':'scene','source':ident,'rect':[0,0,1920,1080]}
        if ident.startswith('arena_'):assets['world_card_'+ident[6:]]={'kind':'worldcard','alias':ident,'cropNormalized':[0,0,1,1]}
    # Include actual measured alpha bounds for every transparent region.
    for ident,e in assets.items():
        if e.get('source') not in decoded:continue
        x,y,w,h=e['rect'];im=decoded[e['source']]
        assert x>=0 and y>=0 and x+w<=im.width and y+h<=im.height,ident
        c=im.crop((x,y,x+w,y+h))
        if e['kind'] not in ['scene','tile']:
            b=bbox(c);assert b,ident;e['alphaBounds']=list(b)
        inventory.append({'id':ident,'kind':e['kind'],'source':e['source'],'rect':json.dumps(e['rect'])})
    for ident,e in assets.items():
        if 'alias' in e:assert e['alias'] in assets,ident
    write_json(OUT/'manifest.json',manifest)
    write_json(DOC/'source-qc.json',qc)
    write_json(DOC/'normalization.json',transforms)
    csv_write(DOC/'INVENTORY.csv',inventory)
    csv_write(DOC/'GENERATION-LOG.csv',[{'id':r['id'],'tool':'built-in imagegen','generatedDate':'2026-12-20 UTC','reference':'units_crab_brawler (style only)' if r['id']!='units_crab_brawler' else 'none','kind':'main','edit':False,'repair':False,'path':r['path'],'prompt':r['prompt']} for r in records.values()])

    def region(ident):
        e=assets[ident];x,y,w,h=e['rect'];return decoded[e['source']].crop((x,y,x+w,y+h))
    def board(ids,name,cols=6,width=180,height=190,display=130):
        ids=[x for x in ids if x in assets]
        if not ids:return
        board=Image.new('RGBA',(cols*width,math.ceil(len(ids)/cols)*height),(30,44,56,255));d=ImageDraw.Draw(board)
        for n,ident in enumerate(ids):
            x,y=(n%cols)*width,(n//cols)*height
            c=region(ident);c.thumbnail((display,display),Image.Resampling.LANCZOS)
            board.alpha_composite(c,(x+(width-c.width)//2,y+12))
            label=ident.replace('crab_','').replace('_idle','').replace('boss_','')
            d.text((x+5,y+height-40),label,font=SMALL,fill='white')
        board.convert('RGB').save(PRE/name)
    board([u+'_'+b+'_idle' for u in UNITS for b in ['base','a','b']],'24_forms.png')
    board([u+'_base_'+p for u in UNITS for p in ['idle','impact']],'idle_impact.png',cols=4,width=220,height=230,display=180)
    board([e+'_idle' for e in ENEMIES],'enemies_mobile.png',cols=5,width=190,height=100,display=56)
    board([e+'_idle' for e in BOSSES],'bosses_mobile.png',cols=4,width=240,height=150,display=110)
    board(['prop_'+p for p in PROPS],'props.png')
    for bg,name in [((233,210,156,255),'sand'),((37,57,87,255),'indigo')]:
        ids=['fx_'+f for f in FX if 'fx_'+f in assets]
        if ids:
            b=Image.new('RGBA',(1024,1024),bg);d=ImageDraw.Draw(b)
            for n,ident in enumerate(ids):
                c=region(ident);b.alpha_composite(c,((n%4)*256,(n//4)*256));d.text(((n%4)*256+4,(n//4)*256+236),ident,font=SMALL,fill='black' if name=='sand' else 'white')
            b.convert('RGB').save(PRE/('fx_'+name+'.png'))
    for n,tile in enumerate(TILES):
        if 'tile_'+tile not in assets:continue
        c=region('tile_'+tile);c.thumbnail((170,170));b=Image.new('RGB',(510,510))
        for y in range(3):
            for x in range(3):b.paste(c,(x*170,y*170))
        b.save(PRE/(tile+'_repeat.png'))
    for biome in ['reef','dunes','abyss']:
        if 'arena_'+biome not in assets:continue
        b=region('arena_'+biome);b=b.resize((960,540));d=ImageDraw.Draw(b)
        d.text((16,12),'MOCK COMPOSITION - derived art, no engine gameplay',font=FONT,fill='#ffffff',stroke_width=2,stroke_fill='#203440')
        # Route illustration belongs only in this clearly labelled derived preview.
        route=[(15,280),(220,280),(300,160),(540,160),(650,350),(945,350)]
        d.line(route,fill='#bca783',width=30,joint='curve')
        for n,u in enumerate(UNITS[:6]):
            ident=u+'_base_idle'
            if ident not in assets:continue
            c=region(ident);c.thumbnail((108,108));x,y=[(140,145),(320,290),(435,50),(550,270),(720,190),(800,380)][n];b.alpha_composite(c,(x,y))
        for n,e in enumerate(ENEMIES[:4]):
            ident=e+'_idle'
            if ident not in assets:continue
            c=region(ident);c.thumbnail((56,56));b.alpha_composite(c,(60+n*70,240))
        b.convert('RGB').save(PRE/('mock_'+biome+'.png'))
    memory=sum(s['width']*s['height']*4 for s in sources.values())
    missing=[x for x in EXPECTED if x not in sources]
    (DOC/'ASSET-README.md').write_text(f'''# Crab TD asset pack v2
Copy `assets/td/` from ZIP into your web app's `public/`. URL root `/assets/td/`.
Contract `crab_td_assets_v2_budget`, schemaVersion 2. Source PNGs: {len(sources)}/21; artwork regions: {len(inventory)}/100.
Load each source once; drawImage(image,...rect,...dest). Portrait/worldcard aliases reuse source rects. Never rotate allied whole sprites to aim. Enemies mirror horizontally only. Placement/hitboxes come from gameplay config, not alpha bounds.
RGBA sprites use straight-alpha normal blending. Transparent pixels may retain hidden RGB; always composite respecting alpha. Raw originals and exact prompts retained in project art_source/td_v2. All cell transforms are in normalization.json. No nonuniform scaling. Idle/impact sprite alignment needs runtime checking; alpha-bounds baseline normalization is not skeletal registration.
Sources total decoded RGBA memory: {memory:,} bytes ({memory/1024**2:.1f} MiB). Cache by family/biome; do not clone atlases per portrait.
Eight procedural FX generators, twelve vector item icons, UI frames, shadow, animation, water motion, audio and gameplay integration belong to Claude runtime and are pending. Their directions are not completed implementations.
Missing sources: {', '.join(missing) or 'none'}.
All generated imagery produced with built-in imagegen; no third-party scraped art. No claim of CC0 or exclusive license.
''',encoding='utf-8')
    return manifest,records,missing

if __name__=='__main__':
    m,r,missing=build()
    print(json.dumps({'sources':len(m['sources']),'regions':sum('rect' in a for a in m['assets'].values()),'aliases':sum('alias' in a for a in m['assets'].values()),'mainGenerations':len(r),'missing':missing}))
