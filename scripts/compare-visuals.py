"""Compare aligned RGBA renders with transparent backgrounds; no automatic replica approval."""
import argparse,json
from pathlib import Path
from PIL import Image
def compare(source,candidate):
    a=source.convert('RGBA');b=candidate.convert('RGBA')
    if a.size!=b.size: raise ValueError('Render dimensions differ')
    intersection=union=error=0
    for x,y in zip(a.getdata(),b.getdata()):
        ax=x[3]>=128;by=y[3]>=128
        union+=ax or by
        if ax and by:
            intersection+=1
            error+=sum(abs(x[i]-y[i]) for i in range(3))
    if not union or not intersection: raise ValueError('Missing overlapping vehicle pixels')
    iou=intersection/union
    mae=error/(intersection*3*255)
    return {'silhouette_iou':iou,'overlap_rgb_mae':mae,'candidate_pass':iou>=.97 and mae<=.03}
def run(source,candidate):
    results={}
    for angle in ('front','rear','side','top','perspective'):
        with Image.open(source/(angle+'.png')) as a, Image.open(candidate/(angle+'.png')) as b:
            if a.mode!='RGBA' or b.mode!='RGBA': raise ValueError('Transparent RGBA renders required')
            results[angle]=compare(a,b)
    return {'views':results,'candidate_pass':all(v['candidate_pass'] for v in results.values()),'human_review_required':True}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('candidate',type=Path);a=p.parse_args()
    report=run(a.source,a.candidate);print(json.dumps(report,indent=2));raise SystemExit(0 if report['candidate_pass'] else 1)
