from pathlib import Path
import base64
r=Path(__file__).resolve().parent
html=(r/'index.html').read_text().replace('<link rel="stylesheet" href="styles.css">','<style>'+(r/'styles.css').read_text()+'</style>')
app='\n'.join(x for x in (r/'app.js').read_text().splitlines() if not x.startswith('import '))
# Offline edition intentionally omits the live workspace and its network requests.
html=html.replace('<button class="nav" data-page="live"><span>↗</span> Live journey planner</button>','').replace('Traffic API not checked','Offline research mode')
html=html.replace('<button class="nav" data-page="personal"><span>★</span> My places & routines</button>','').replace('<button class="nav" data-page="reports"><span>!</span> Community reports</button>','')
app='function disposePersonal(){}\nfunction disposeLive(){}\nfunction renderLive(){throw Error("Live mode requires the server")}\n'+app
for name in ('observations.csv','model.json'):
    mime='text/csv' if name.endswith('.csv') else 'application/json'
    uri=f'data:{mime};base64,'+base64.b64encode((r/'data'/name).read_bytes()).decode()
    app=app.replace(f'href="data/{name}" download',f'href="{uri}" download="{name}"')
code=(r/'model-data.js').read_text()+'\n'+(r/'engine.mjs').read_text().replace('export ','')+'\n'+app
html=html.replace('<script src="model-data.js"></script><script type="module" src="app.js"></script>','<script>'+code+'</script>')
(r/'TempoFlow_Offline.html').write_text(html)
