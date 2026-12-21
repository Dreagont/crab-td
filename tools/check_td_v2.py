"""Contract checks and packaging; visual failures remain explicitly recorded."""
from build_td_v2 import *
import hashlib

def check_and_zip():
    m=json.loads((OUT/'manifest.json').read_text(encoding='utf-8'))
    a=m['assets'];s=m['sources']
    assert m['schemaVersion']==2 and m['contract']=='crab_td_assets_v2_budget'
    assert len(s)==21 and set(s)==set(EXPECTED)
    assert len([v for v in a.values() if 'rect' in v])==100
    assert sum('alias' in v for v in a.values())==28
    assert sum(v.get('source')=='procedural' for v in a.values())==8
    assert len({v['path'] for v in s.values()})==21
    opened={};source_rows=[]
    for ident,e in s.items():
        p=OUT/e['path']
        assert p.read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
        im=Image.open(p);im.load();assert im.size==(e['width'],e['height'])
        opaque=ident in SCENES or ident=='path_tiles'
        assert im.mode==('RGB' if opaque else 'RGBA'),ident
        if not opaque:assert im.getchannel('A').getextrema()[0]==0,ident
        opened[ident]=im
        source_rows.append({'id':ident,'path':e['path'],'width':im.width,'height':im.height,'mode':im.mode,'bytes':p.stat().st_size,'decodedRGBABytes':im.width*im.height*4,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
    for ident,e in a.items():
        if 'alias' in e:
            assert e['alias'] in a and 'rect' in a[e['alias']],ident
        if 'rect' not in e:continue
        x,y,w,h=e['rect'];im=opened[e['source']]
        assert min(x,y)>=0 and w>0 and h>0 and x+w<=im.width and y+h<=im.height,ident
        if e['kind'] in ['unit','enemy','boss','prop']:
            b=e['alphaBounds'];assert b[0]>=30 and b[1]>=30 and b[2]<=482 and b[3]<=425,(ident,b)
        for point in e.get('anchors',{}).values():assert all(0<=v<=1 for v in point),(ident,point)
    for n in [4,5]:
        im=opened['enemies_02'];x,y=(n%3)*512,(n//3)*512
        assert im.crop((x,y,x+512,y+512)).getchannel('A').getextrema()==(0,0)
    summary=json.loads((DOC/'QC-SUMMARY.json').read_text())
    failed=[i for i,e in a.items() if 'rect' in e and e.get('qc',{}).get('status')=='Fail']
    assert len(failed)==summary['failedRegions']==28
    assert summary['mainGenerationCalls']==21 and summary['repairGenerationCalls']==0
    csv_write(DOC/'SOURCE-INVENTORY.csv',source_rows)
    result={'technicalContract':'Pass','visualApproval':'Partial — 28 failed regions; see QC report','sourcePNGs':21,'artworkRegions':100,'aliases':28,'proceduralFXDeclarations':8,'failedRegions':28,'mainGenerationCalls':21,'repairGenerationCalls':0}
    write_json(DOC/'VALIDATION.json',result)
    archive=ROOT/'crab_td_assets_v2_budget.zip'
    with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for p in sorted(OUT.rglob('*')):
            if p.is_file():z.write(p,'assets/td/'+p.relative_to(OUT).as_posix())
        for p in sorted(DOC.rglob('*')):
            if p.is_file():z.write(p,'delivery/'+p.relative_to(DOC).as_posix())
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        assert len([p for p in z.namelist() if p.startswith('assets/td/') and p.endswith('.png')])==21
        assert 'assets/td/manifest.json' in z.namelist()
    print(json.dumps(dict(result,zip=str(archive),zipBytes=archive.stat().st_size)))

if __name__=='__main__':check_and_zip()
