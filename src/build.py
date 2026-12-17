import io
r=lambda f: open(f,encoding='utf-8').read()
# библиотека PDF встроена в страницу: презентация не зависит от того, открывается ли у посетителя CDN
jspdf=r('lib/jspdf.umd.min.js').replace('</script','<\\/script').replace('//# sourceMappingURL=jspdf.umd.min.js.map','')
import json
snapshot=json.dumps(json.loads(r('../scenarios.json')),ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
html=f'''<title>Завод воды АРКТИКА</title>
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
open('../index.html','w',encoding='utf-8').write(full)
