import json, sys, time, urllib.request, urllib.parse
rows=[r for r in json.load(open(sys.argv[1]))['write'] if not r.get('brand')]
print('independents',len(rows),file=sys.stderr)
URL='https://overpass-api.de/api/interpreter'
out={}
CH=150
for i in range(0,len(rows),CH):
    chunk=rows[i:i+CH]
    parts=[]
    for kind in ('node','way','relation'):
        ids=[r['osm_id'].split('/')[1] for r in chunk if r['osm_id'].startswith(kind)]
        if ids: parts.append(f"{kind}(id:{','.join(ids)});")
    q='[out:json][timeout:120];('+''.join(parts)+');out meta center;'
    for attempt in (1,2,3):
        try:
            req=urllib.request.Request(URL,data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'brush-registry-audit/1.0'})
            data=json.load(urllib.request.urlopen(req,timeout=180)); break
        except urllib.error.HTTPError as e:
            if e.code==429: sys.exit('429 stop')
            if attempt==3: sys.exit(f'HTTP {e.code}')
            time.sleep(60)
    for el in data['elements']:
        out[f"{el['type']}/{el['id']}"]={'ts':el.get('timestamp'),'tags':el.get('tags',{})}
    print(i,len(out),file=sys.stderr); time.sleep(10)
json.dump({'rows':rows,'meta':out},open(sys.argv[2],'w'),ensure_ascii=False)
