"""Write reviewable art handoff, region QC and copy-compatible ZIP."""
from build_td_v2 import *

def finalize():
    m,records,missing=build()
    assets=m['assets']
    issues=[]
    def issue(ident,reason,severity='Fail'):
        if ident not in assets:return
        e=assets[ident]
        issues.append({'id':ident,'source':e.get('source'),'rect':e.get('rect'),'status':severity,'reason':reason})
        e['qc']={'status':severity,'reason':reason}
        if severity=='Fail':e['fallback']={'type':'labelled_placeholder','label':ident,'renderer':'drawAssetFallback (delivery/asset-fallback.js)'}
    for b in ['base','a','b']:
        for p in ['idle','impact']:
            issue('crab_storm_'+b+'_'+p,'Visible square smoky backdrop and attached electrical light remain in alpha; repair background separation and remove baked VFX.')
    for p in ['idle','impact']:
        issue('crab_guard_a_'+p,'Branch A has wide pincer claws instead of the required joined fan shield plates; silhouette reads as sweeping damage, not shield area slow.')
    issue('crab_hexer_base_impact','Bladder opens into a flowerlike vent; check whether this is acceptable deformation or equipment discontinuity.','Warn')
    for f in FX:
        issue('fx_'+f,'Pale semiopaque textured backdrop persists in the alpha channel, forming a visible rectangle on both sand and indigo. Do not ship as a clean effect; repair alpha without losing soft effect edges.')
    for f in TILES:
        issue('tile_'+f,'3x3 repeat reveals nonmatching opposing edges / repeated patch boundaries; not approved as strictly seamless. Use a flat procedural path fill until edges are repaired.')
    issue('boss_reef_warden_idle','Boss silhouette is close to Brawler A; strengthen coral gate ridges in a future repair.','Warn')
    issue('boss_dune_crusher_idle','Broad hammer geometry reads well but family is close to allied crusher; strengthen enemy head and stone material.','Warn')
    for unit in UNITS:
        for b in ['base','a','b']:
            for p in ['idle','impact']:
                ident=unit+'_'+b+'_'+p
                if ident in assets and 'qc' not in assets[ident]:assets[ident]['qc']={'status':'Pass','scope':'Static art review only; runtime alignment and aim NotRun'}
    # Anchors are hand-picked from the generated raw 512-equivalent cells, then
    # mapped through the exact recorded crop/scale/translation. No guessed rects.
    transforms=json.loads((DOC/'normalization.json').read_text(encoding='utf-8'))
    points={
        'crab_brawler':[(360,360),(382,355),(400,390),(368,412),(390,410),(405,420)],
        'crab_guard':[(367,365),(390,370),(399,390),(367,391),(394,400),(400,405)],
        'crab_artillery':[(340,154),(305,159),(393,150),(340,178),(305,195),(393,190)],
        'crab_hexer':[(359,389),(370,390),(395,407),(367,387),(376,413),(405,425)],
        'crab_frost':[(371,378),(384,371),(401,396),(372,410),(399,420),(415,421)],
        'crab_sand':[(365,370),(386,372),(400,409),(374,405),(393,411),(413,425)],
        'crab_storm':[(367,355),(386,355),(360,355),(369,385),(387,385),(360,385)],
        'crab_eclipse':[(374,362),(390,361),(395,365),(376,408),(398,413),(401,414)]
    }
    for unit in UNITS:
        source='units_'+unit
        if source not in transforms:continue
        raw=Image.open(RAW/(source+'.png'));cw,ch=raw.width/3,raw.height/2
        for t in transforms[source]:
            n=t['cell'];branch=['base','a','b'][n%3];pose=['idle','impact'][n//3]
            e=assets[unit+'_'+branch+'_'+pose]
            bx,by=t['crop'][:2];sx,sy=t['offset'];scale=t['scale']
            px,py=points[unit][n]
            muzzle=[round(((px/512*cw-bx)*scale+sx)/512,5),round(((py/512*ch-by)*scale+sy)/512,5)]
            body=[round(((256/512*cw-bx)*scale+sx)/512,5),round(((240/512*ch-by)*scale+sy)/512,5)]
            e['anchors']={'body':body,'muzzle':muzzle}
            e['anchorStatus']='manual image landmark; runtime aiming NotRun'
    # Portrait aliases inherit source repair state.
    for ident,e in assets.items():
        if e.get('alias') in assets and assets[e['alias']].get('qc',{}).get('status')=='Fail':
            e['qc']={'status':'Fail','reason':'Alias refers to a region marked for repair.'}
    write_json(OUT/'manifest.json',m)
    write_json(DOC/'REPAIR-LIST.json',issues)
    write_json(DOC/'QC-SUMMARY.json',{'sources':len(m['sources']),'artworkRegions':sum('rect' in e for e in assets.values()),'failedRegions':sum(i['status']=='Fail' for i in issues),'warnRegions':sum(i['status']=='Warn' for i in issues),'mainGenerationCalls':len(records),'repairGenerationCalls':0,'missingSources':missing,'runtimeGameplay':'NotRun'})
    csv_write(DOC/'REGION-QC.csv',[{'id':i,'kind':e['kind'],'status':e.get('qc',{}).get('status','Pass' if 'rect' in e else 'NotRun' if e.get('source')=='procedural' else 'Derived'),'scope':e.get('qc',{}).get('reason',e.get('qc',{}).get('scope','Static image inspection; see QC report'))} for i,e in assets.items()])
    lifetimes=[.12,.08,.10,.4,.35,.4,1.2,2.0,.8,.7,.35,.3,.6,.65,.45,.6]
    meanings=['warm curved pincer strike','angular heavy hit','short organic cannon flash','recoil smoke','neutral shell fragments','conch impact water','shoreline foam scroll','water-light overlay','ground acid decal','DOT vapor','ice projectile accent','area slow burst','storm anticipation','eclipse pulse','eclipse trail particle','empty shell on branch change']
    lines=['# FX catalog','', 'Sixteen generated organic textures, eight procedural directions. All generated textures use straight alpha with normal blend unless runtime explicitly chooses otherwise. Low-quality fallback is a direction for Claude, not a shipped image. Runtime composition/animation is NotRun.','', '| ID | Source / rect | Blend | Anchor | Lifetime s | Suggested display | Layer | Low quality substitute | Purpose |','|---|---|---|---|---:|---|---|---|---|']
    for n,f in enumerate(FX):
        i='fx_'+f;e=assets.get(i);rect=json.dumps(e['rect']) if e else 'missing'
        ground=f in ['foam_patch','caustic_soft','acid_splat']
        lines.append(f'| {i} | fx / {rect} | normal | center .5,.5 | {lifetimes[n]} | '+('32–96px' if f not in ['foam_patch','caustic_soft'] else '64–160px clipped')+f' | {"under sprites" if ground else "above hit or emitter"} | '+('omit' if ground else 'small tinted ellipse / line')+f' | {meanings[n]} |')
    for f in PROC:
        lines.append(f'| fx_{f} | procedural — Claude implementation pending | normal | center .5,.5 | event config | gameplay radius config | '+('under sprites' if f in ['slow_ring','boss_warning','upgrade_ring','horn_wave'] else 'event overlay')+' | simple arc / line | vector '+f.replace('_',' ')+' |')
    (DOC/'FX-CATALOG.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
    # The fallback is deliberately labelled so failed artwork is not disguised.
    (DOC/'asset-fallback.js').write_text('''/** Call this for entries whose qc.status is Fail; integrate in your own loader. */
export function drawAssetFallback(ctx, id, x, y, size = 80) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#394d62';
  ctx.strokeStyle = '#e5ad63'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -size*.3, size*.32, size*.22, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.font = `${Math.max(9,size*.12)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff0c9';
  ctx.fillText('REPAIR', 0, -size*.3); ctx.fillText(id, 0, size*.03); ctx.restore();
}
''',encoding='utf-8')
    # ZIP is created separately after visual review and report edits.
    print(json.dumps({'sources':len(m['sources']),'regions':sum('rect' in a for a in assets.values()),'flagged':len(issues),'missing':missing}))

if __name__=='__main__':finalize()
