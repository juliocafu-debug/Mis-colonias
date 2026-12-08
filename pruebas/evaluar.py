"""Evalúa /api/search de un servidor: acierto si la colonia esperada sale entre los 5 primeros."""
import json, re, sys, unicodedata, urllib.parse, urllib.request
def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()
EXP = {
"Adolfo Domínguez Agua Fresca":[r"adolfo dominguez.*agua fresca"],
"Loewe 7":[r"loewe.*\b7\b"],
"Agua Brava":[r"agua brava"],
"Varón Dandy":[r"varon dand"],
"Nenuco":[r"nenuco"],
"Massimo Dutti":[r"massimo dutti"],
"Zara Vibrant Leather":[r"zara.*vibrant leather"],
"Deliplus":[r"deliplus", r"mercadona"],
"Halloween":[r"halloween"],
"Carolina Herrera 212":[r"carolina herrera.*\b212\b"],
"Paco Rabanne 1 Million":[r"rabanne.*\b1 million"],
"Sauvage Dior":[r"dior.*sauvage|sauvage.*dior"],
"Chanel Bleu":[r"chanel.*bleu|bleu.*chanel"],
"Azzaro Pour Homme":[r"azzaro.*pour homme"],
"Don Algodón":[r"don algodon"],
"Banderas The Secret":[r"banderas.*the secret"],
"Vetiver Carven":[r"carven.*vetiver"],
"Lacoste Blanc":[r"lacoste.*blanc"],
"Equivalenza":[r"equivalenza"],
"Saphir":[r"^saphir\b"],
"VIBRANT INEATHER":[r"zara.*vibrant leather"],
"SAUVACE":[r"dior.*sauvage"],
"DIOR SAUVACE":[r"dior.*sauvage"],
"AQUA BRAVA":[r"agua brava"],
"VARON DANDI":[r"varon dand"],
"NENUCO AGUA DE COLONIA":[r"nenuco"],
"LOEWE 7 ANONIMO":[r"loewe.*anonimo"],
"HALLOWEEN MAN":[r"halloween.*\bman\b"],
"ADOLFO DOMINGUEZ":[r"adolfo dominguez"],
"One Million":[r"rabanne.*\b1 million"],
"CH Good Girl":[r"good girl"],
"Yves Saint Laurent Libre":[r"laurent.*libre"],
"Alvarez Gomez":[r"alvarez gomez"],
"Caravan":[r"^caravan\b"],
"Instituto Español":[r"^instituto espanol"],
"Flor de Mayo":[r"^flor de mayo"],
"Women'secret":[r"women ?s?ecret"],
"Bershka":[r"bershka"],
"Pull&Bear":[r"pull bear"],
"Mango":[r"^mango\b"],
"Tous":[r"^tous\b"],
"Mercadona perfume":[r"deliplus|mercadona"],
"Deliplus colonia":[r"deliplus|mercadona"],
"Primor":[r"^primor\b"],
"Sephora":[r"sephora"],
"Agua de Sevilla":[r"^agua de sevilla"],
"Heno de Pravia":[r"heno de pravia"],
"Gal":[r"^gal\b"],
"Maderas de Oriente":[r"maderas de oriente"],
"Victorio & Lucchino":[r"victorio"],
"Aire de Sevilla":[r"aire de sevilla"],
}
base = sys.argv[1]
files = sys.argv[2:]
out = []
for fn in files:
    qs = [l.strip() for l in open(fn) if l.strip()]
    seen = set()
    hits5 = hits1 = total = 0
    for q in qs:
        if q in seen: continue
        seen.add(q)
        url = base.rstrip('/') + '/api/search?' + urllib.parse.urlencode({'q': q})
        try:
            d = json.load(urllib.request.urlopen(url, timeout=60))
            res = d.get('results', [])
        except Exception as e:
            res = []
        labels = [norm(x.get('brand', '') + ' ' + x.get('name', '')) for x in res]
        ok5 = any(re.search(p, l) for p in EXP.get(q, ['$^']) for l in labels[:5])
        ok1 = bool(labels) and any(re.search(p, labels[0]) for p in EXP.get(q, ['$^']))
        total += 1; hits5 += ok5; hits1 += ok1
        srcs = sorted(set(x.get('fuente', 'externo') for x in res[:5]))
        out.append((fn, q, ok5, ok1, len(res), '; '.join(f"{x.get('brand','')} - {x.get('name','')}" for x in res[:3])))
        print(('OK ' if ok5 else 'NO ') + ('1' if ok1 else ' ') + f" {q:30s} n={len(res):2d} {','.join(srcs):22s} | " + '; '.join(f"{x.get('brand','')} - {x.get('name','')}" for x in res[:3]))
    print(f"== {fn}: top-5 {hits5}/{total}, top-1 {hits1}/{total}")
