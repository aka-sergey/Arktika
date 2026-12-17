import io
r=lambda f: open(f,encoding='utf-8').read()
# библиотека PDF встроена в страницу: презентация не зависит от того, открывается ли у посетителя CDN
jspdf=r('lib/jspdf.umd.min.js').replace('</script','<\\/script').replace('//# sourceMappingURL=jspdf.umd.min.js.map','')
import json
snapshot=json.dumps(json.loads(r('../scenarios.json')),ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
html=f'''<title>Арктика · Финансовая модель</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Golos+Text:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap">
<style>
{r('style.css')}
</style>
{r('body.html')}
<script type="application/json" id="shared-snapshot">{snapshot}</script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"></script>
<script>
{jspdf}
</script>
<script>
{r('engine.js')}
{r('meta.js')}
{r('excel.js')}
{r('pdffont.js')}
{r('pdf.js')}
{r('ui.js')}
</script>
'''
print(len(html))

# самостоятельная страница для GitHub Pages или открытия с диска
full='<!doctype html>\n<html lang="ru">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<style>body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>\n</head>\n<body>\n'+html+'</body>\n</html>\n'
open('../model.html','w',encoding='utf-8').write(full)

# Данные карты и прогноза берём из тех же источников, что и полные разделы.
raw=r('../rynok.html')
market=json.JSONDecoder().raw_decode(raw.split('<script>const M=',1)[1])[0]
pos={v['b']:v for v in market['pos']}
def brand(b):
    meta=pos[b['b']]
    return dict(name=b['b'],price=b['p'][0],ru=meta['ru'],y=meta['t']-meta['n'])
points={key:[brand(b) for b in market[key] if b['b'] in pos and b.get('p')] for key in ['glass','pet']}
scenario=next(s for s in json.loads(snapshot)['scenarios'].values() if any(t['start']==150 and t['l']==30 for t in s['utypes']) and any(b['qty']==50 and any(t['id']==b['type'] and t['l']==130 for t in s['utypes']) for b in s['batches']))
data=json.dumps(dict(market=points,scenario=scenario),ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
page=r('home.html').replace('<!--MACHINE-->',r('cycle.html')).replace('__DATA__',data).replace('__ENGINE__',r('engine.js')).replace('__DASHBOARD__',r('dashboard.js'))
open('../index.html','w',encoding='utf-8').write(page)

# Один модуль для экспозиции и детального разбора.
archive=r('../talaya.html')
a='<!-- CYCLE-START -->'
b='<!-- CYCLE-END -->'
archive=archive.split(a,1)[0]+a+'\n'+r('cycle.html')+b+archive.split(b,1)[1]
open('../talaya.html','w',encoding='utf-8').write(archive)
start=raw.index('/* ===== РАСЧЁТНОЕ ЯДРО')
raw=raw[:start]+r('engine.js')+raw[raw.index('</script>',start):]
open('../rynok.html','w',encoding='utf-8').write(raw)
