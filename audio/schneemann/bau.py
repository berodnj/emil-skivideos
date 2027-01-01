"""Baut Ton und Zeitplan des Schneemann-Videos: Dialog (Qwen3-TTS Base, Apache 2.0; Sprachvorbild: synthetische Beispiele aus Kartoffel-TinyVoca von SebastianBodza, CC BY 4.0), eigene Musik und Geraeusche.
Eingang: audio/schneemann/roh/*.wav und zeilen.json. Ausgang: voiceover.wav, scenes/timing-schneemann(-ton).json"""
import json, os, wave
import numpy as np
W = os.path.dirname(os.path.abspath(__file__)); SR = 48000; rng = np.random.default_rng(23)
P = json.load(open(f'{W}/zeilen.json')); roh = {}
def lade(k):
    if k not in roh:
        with wave.open(f'{W}/roh/{k}.wav') as w: r = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
        roh[k] = np.interp(np.arange(int(len(a) * SR / r)) * r / SR, np.arange(len(a)), a)
    return roh[k]
t = 0; szenen, zeilen, gruppen, st = [], {}, [], []
for sz in P:
    s0 = t; t += sz['vor']
    for z in sz['zeilen']:
        q = lade(z['take'])[int(z['von'] * SR):int(z['bis'] * SR)].copy(); ix = np.where(np.abs(q) > .015)[0]; lo = max(0, ix[0] - 1200); q = q[lo:ix[-1] + 4500]
        q[:300] *= np.linspace(0, 1, 300); f = min(3000, len(q)); q[-f:] *= np.linspace(1, 0, f); q *= .15 * z.get('laut', 1) / np.sqrt(np.mean(q[np.abs(q) > .02] ** 2)); d = len(q) / SR; off = t - z['von'] - lo / SR
        ws = z['text'].split(); zt = [max(t, x + off) for x in z['zeiten']]; assert len(ws) == len(zt), (z['id'], len(ws), len(zt))
        env = [float(np.sqrt(np.mean(q[int(i * SR / 30):int((i + 1) * SR / 30) + 1] ** 2))) for i in range(int(d * 30))]; m = np.percentile(env, 90)
        zeilen[z['id']] = dict(s=round(t, 3), d=round(d, 3), w=[round(x, 3) for x in zt], env=[round(min(1, (e / m) ** .8) if e > m * .1 else 0, 2) for e in env]); st.append((t, q)); teil = []
        ruf = lambda w: w.strip('!.,:?&') in ('Eins', 'Zwei', 'Drei', 'Hilfe') and w[-1] in '!:.,'
        for i, w in enumerate(ws):
            allein = ruf(w)
            if allein and teil: gruppen.append(dict(s=teil[0]['s'], e=zt[i], w=teil)); teil = []
            teil.append(dict(t=w.upper() if allein else w, s=round(zt[i], 3)))
            if allein or len(teil) == 3 or w[-1] in '.!?,:' or i == len(ws) - 1:
                gruppen.append(dict(s=teil[0]['s'], e=round(min(zt[i + 1] if i + 1 < len(ws) else t + d + .15, zt[i] + 1.1), 3), ruf=allein, w=teil)); teil = []
        t += d + z['nach']
    t = round((t + sz['nach']) * 30) / 30; szenen.append(dict(id=sz['id'], s=round(s0, 4), e=round(t, 4)))
D = t; N = int(round(D * SR)); mus, fx, sp = np.zeros((N, 2)), np.zeros((N, 2)), np.zeros(N)
def add(b, s, at, g=1., pan=0.):
    i = int(at * SR); s = s[max(0, -i):]; i = max(0, i); n = min(len(s), N - i)
    if n > 0: b[i:i + n, 0] += s[:n] * g * (1 - max(0, pan)); b[i:i + n, 1] += s[:n] * g * (1 + min(0, pan))
def tt(d): return np.arange(int(d * SR)) / SR
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def zupf(m, d=.5, ab=7): x = tt(d); return sum(np.sin(2 * np.pi * hz(m) * k * x) / k ** 1.5 * np.exp(-x * ab * (1 + k * .25)) for k in range(1, 7)) * np.minimum(1, x * 400)
def str_(m, d, an=.05, ab=.15):
    x = tt(d); o = 0
    for det in (.997, 1.003): ph = 2 * np.pi * hz(m) * det * x + .02 * np.sin(2 * np.pi * 5.3 * x); o = o + sum(np.sin(k * ph) / k ** 1.45 * np.exp(-k / 7) for k in range(1, 9))
    return o / 2 * np.minimum(1, x / an) * np.minimum(1, (d - x) / ab)
def tuba(m, d=.3): x = tt(d); return sum(np.sin(2 * np.pi * hz(m) * k * x) / k ** 1.6 for k in range(1, 6)) * np.minimum(1, x * 60) * np.minimum(1, (d - x) / .1)
def rausch(d, k): n = int(d * SR); q = np.cumsum(np.concatenate([np.zeros(k), rng.normal(size=n + 1)])); return ((q[k:] - q[:-k]) / np.sqrt(k))[:n]
def pauke(at, g=.7): x = tt(.9); add(mus, np.sin(2 * np.pi * np.cumsum(48 + 40 * np.exp(-x * 25)) / SR) * np.exp(-x * 5), at, g)
S = {z['id']: (z['s'], min(z['e'], D)) for z in szenen}; L = {k: (v['s'], v['s'] + v['d']) for k, v in zeilen.items()}
def polka(a, b, schlag, akk, g=1.): # eigene Oompah-Begleitung mit Zupfmelodie
    i = 0
    while a + i * schlag < b - .08:
        c = akk[(i // 8) % len(akk)]; x = a + i * schlag
        if i % 4 == 0: add(mus, tuba(c[0] - 24), x, .2 * g)
        elif i % 4 == 2: add(mus, tuba(c[2] - 24), x, .17 * g)
        else: [add(mus, zupf(m, .22, 16), x, .05 * g, .3) for m in c]
        if i % 8 in (0, 1, 3, 4, 6): add(mus, zupf(c[[0, 1, 0, 2, 1, 0, 2, 0][i % 8]] + 12, .4, 8), x, .075 * g, -.35)
        i += 1
F, B, C, Dm, G = [65, 69, 72], [58, 62, 65], [60, 64, 67], [62, 65, 69], [55, 59, 62]
def treib(a, b, schlag, akk, g):
    i = 0
    while a + i * schlag < b - .05:
        c = akk[(i // 8) % len(akk)]; x = a + i * schlag; k = 1 + (x - a) / (b - a) * .4; add(mus, str_(c[[0, 1, 2, 1, 0, 2, 1, 2][i % 8]], schlag * 1.15, .01, .06), x, .12 * g * k, .3 * (-1) ** i)
        if i % 4 == 0: pauke(x, .5 * k); add(mus, tuba(c[0] - 24, .25), x, .2 * g)
        i += 1
def wusch(at, d=.45, g=.06, k=4): add(fx, rausch(d, k) * np.sin(np.pi * tt(d) / d), at, g)
def krach(at, g=1.): x = tt(1.8); add(fx, np.sin(2 * np.pi * np.cumsum(30 + 60 * np.exp(-x * 12)) / SR) * np.exp(-x * 3.4), at, 1. * g); add(fx, rausch(1.6, 40) * np.exp(-tt(1.6) * 2.4), at, .3 * g); add(fx, rausch(.9, 5) * np.exp(-tt(.9) * 5), at, .16 * g)
def fahrt(a, b, g, tempo): d = b - a; q = tt(d); [add(fx, rausch(d, k) * (.65 + .35 * np.sin(2 * np.pi * tempo * q + p)) * np.minimum(1, q / .08) * np.minimum(1, (d - q) / .08), a, g * h, p) for k, h, p in ((3, .5, -.5), (22, 1, .5))]
def wind(a, b, g): d = b - a; q = tt(d); [add(fx, rausch(d, k) * (.6 + .4 * np.sin(2 * np.pi * f * q + p)) * np.minimum(1, q / .3) * np.minimum(1, (d - q) / .2), a, g, p) for k, f, p in ((45, .31, -.6), (90, .23, .6))]
def pieps(at, f=880, d=.16, g=.09): x = tt(d); add(fx, (np.sin(2 * np.pi * f * x) + .3 * np.sin(4 * np.pi * f * x)) * np.minimum(1, x * 200) * np.minimum(1, (d - x) / .03), at, g)
# Zeitmarken: jeder Schnitt haengt an einem Wort oder Aufprall
W_ = lambda k, i: zeilen[k]['w'][i]
FLUG = .36; frei = W_('n1', 4) + .02; nah1 = W_('n1', 6) - .05; huepf1 = L['e1'][1] + .22
huepf2 = L['v4a'][1] + .02; huepf3 = L['v4b'][1] + .02; augen = L['v4c'][1] + .75; tipp = L['e3'][1] + .6; dreht = tipp + .75; gesicht = dreht + .42
stopp = L['v5'][1] + .2; loch = L['v6'][1] + .22; nimmt = L['e7'][1] + .35; stummel = nimmt + .78; boese = L['n2'][1] + .3; paff_ = boese + 1.72
still = L['v8'][1] + .3; huepf4 = still + .25; huepf5 = still + 1.15; frei2 = huepf5 + FLUG + .22; huepf6 = L['v9'][1] + .55
M_ = dict(frei=frei, nah1=nah1, huepf1=huepf1, huepf2=huepf2, huepf3=huepf3, augen=augen, tipp=tipp, dreht=dreht, gesicht=gesicht, stopp=stopp, loch=loch, nimmt=nimmt, stummel=stummel, boese=boese, paff=paff_, still=still, huepf4=huepf4, huepf5=huepf5, frei2=frei2, huepf6=huepf6)
def paff(at, g=1.): add(fx, rausch(.35, 3) * np.exp(-tt(.35) * 26), at, .5 * g); add(fx, rausch(.5, 22) * np.exp(-tt(.5) * 13), at, .6 * g); x = tt(.25); add(fx, np.sin(2 * np.pi * np.cumsum(90 + 160 * np.exp(-x * 30)) / SR) * np.exp(-x * 18), at, .6 * g)
def schritte(a, b, dt, g):
    i = 0
    while a + i * dt < b: add(fx, rausch(.16, 7 + 4 * (i % 2)) * np.exp(-tt(.16) * 26) * np.minimum(1, tt(.16) / .012), a + i * dt, g, .25 * (-1) ** i); i += 1
def grollen(a, b, g0, g1): d = b - a; q = tt(d); k = g0 + (g1 - g0) * q / d; add(fx, rausch(d, 160) * k * (.7 + .3 * np.sin(2 * np.pi * 3.1 * q)) * np.minimum(1, q / .1) * np.minimum(1, (d - q) / .06), a); add(fx, rausch(d, 26) * k * .35 * np.minimum(1, q / .1) * np.minimum(1, (d - q) / .06), a)
def gleit(at, d, f0, f1, g): x = tt(d); add(fx, np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * x / d) / SR) * np.sin(np.pi * x / d), at, g)
def hops(at, g=1.): # Feder beim Absprung, dumpfer Schneeaufprall
    gleit(at, .2, 240, 620, .055 * g); plumps(at + FLUG, g)
def plumps(at, g=1.): x = tt(.5); add(fx, np.sin(2 * np.pi * np.cumsum(44 + 75 * np.exp(-x * 22)) / SR) * np.exp(-x * 9), at, .8 * g); add(fx, rausch(.4, 18) * np.exp(-tt(.4) * 12), at, .42 * g); add(fx, rausch(.25, 5) * np.exp(-tt(.25) * 20), at, .16 * g)
def kau(a, b, g=.07):
    i = 0
    while a + i * .24 < b: add(fx, rausch(.09, 2) * np.exp(-tt(.09) * 45) * (.7 + .3 * (i % 2)), a + i * .24, g, .3); i += 1
def knack(at, g=.16): add(fx, rausch(.12, 2) * np.exp(-tt(.12) * 55), at, g, .2); add(fx, rausch(.07, 2) * np.exp(-tt(.07) * 60), at + .06, g * .7, .2)
def holz(at, g=.1): x = tt(.12); add(fx, (np.sin(2 * np.pi * 620 * x) + .5 * np.sin(2 * np.pi * 1130 * x)) * np.exp(-x * 45), at, g)
def schleich(a, b, schlag, noten, g=.1): # Schleichmotiv: gezupfter Bass mit Pausen
    i = 0
    while a + i * schlag < b - .05:
        m = noten[i % len(noten)]
        if m: add(mus, zupf(m, .35, 10), a + i * schlag, g); add(mus, tuba(m - 12, .16), a + i * schlag, g * .9)
        i += 1
def stich(at, noten=(74, 75, 80, 81), g=.07, d=.7): [add(mus, str_(m, d, .008, .35), at, g, .3 * (-1) ** i) for i, m in enumerate(noten)]
def herz(at, g=.5):
    for o, k in ((0, 1), (.17, .7)): x = tt(.25); add(fx, np.sin(2 * np.pi * np.cumsum(46 + 24 * np.exp(-x * 30)) / SR) * np.exp(-x * 14), at + o, g * k)
SCH = [50, 0, 53, 0, 56, 55, 53, 0, 50, 0, 49, 0, 50, 0, 0, 0]
LAUF = np.pi / 14.5
# Auftakt: Musik bricht genau beim Hinsehen ab
wind(0, S['frage'][0], .05); schleich(.02, frei - .05, .165, SCH, .13)
for a in (-.14, .52, 1.18, frei - .42): (hops(a, .5 + .12 * a) if a > 0 else plumps(a + FLUG, .5))
kau(0, frei - .1, .06); stich(frei, (74, 80), .06, .5); pieps(nah1 + .5, 1250, .07, .05); pieps(nah1 + 1., 1100, .07, .05)
a, b = S['frage']; wind(a, b, .04); schleich(a, L['e1'][0] - .1, .33, [50, 0, 53, 0, 56, 0, 55, 0], .07); polka(L['e1'][0], huepf1 - .1, .215, [F, C], .7); knack(L['e1'][0] - .35)
hops(huepf1, 1.25); stich(huepf1 + FLUG, (62, 68, 74, 80), .07, .8); schleich(L['v2'][0], L['e2'][0] - .05, .22, [50, 53, 56, 53], .08); polka(L['e2'][0], L['e2'][1], .215, [B], .6)
kau(L['e2'][1] + .2, S['test'][0], .07); holz(L['e2'][1] + .3, .07); gleit(L['e2'][1] + .28, .22, 500, 760, .04)
a, b = S['test']; wind(a, b, .05); schleich(a, L['v4a'][0] - .15, .2, SCH, .08)
for i, (k, h) in enumerate((('v4a', huepf2), ('v4b', huepf3), ('v4c', None))):
    pauke(L[k][0], .8 + .15 * i); [add(mus, zupf(m + i * 2, .6, 7), L[k][0], .09) for m in (50, 56, 62)]
    if h: hops(h, .9 + .3 * i)
x0 = L['v4c'][1]; [add(mus, str_(m, tipp - x0 - .1, .5, .1), x0, .035) for m in (38, 44, 50)]; stich(augen, (74, 75), .03, .5)
for i in range(int((tipp - x0 - .3) / .62)): herz(x0 + .15 + i * .62, .55)
holz(tipp, .2); holz(tipp + .3, .2); herz(tipp + .55, .6); wusch(gesicht - .12, .3, .14, 4); stich(gesicht, (62, 68, 74, 75, 80, 81), .085, b - gesicht + .1); pauke(gesicht, 1.); knack(gesicht + .25, .08)
a, b = S['jagd']; treib(a, stopp - .05, .125, [Dm, B, Dm, [61, 64, 67]], 1.15); schritte(a, stopp - .05, LAUF, .2); wusch(a - .1, .35, .12)
h = a + .1
while h < stopp - .5: plumps(h, .5); h += .42
wusch(L['e4'][1] - .02, .35, .12, 5); wusch(L['v5'][0] - .25, .3, .1, 5); wusch(stopp - .25, .55, .22, 4); plumps(stopp + FLUG - .02, .9); add(mus, tuba(41, .3), stopp + .2, .22)
wind(stopp, b, .045); schleich(L['e5'][0], L['v6'][0], .24, [53, 0, 57, 0, 60, 0, 57, 0], .07); schleich(L['v6'][0], loch, .24, [50, 0, 53, 0, 56, 0, 53, 0], .07)
for i, m in enumerate((65, 61, 58)): add(mus, zupf(m, 1.2, 3.5), loch + .15 + i * .42, .09) # Musik haelt an
holz(loch + .5, .05); holz(loch + .95, .05); add(mus, tuba(46, .35), L['e6'][1] + .1, .2); add(mus, tuba(41, .6), L['e6'][1] + .46, .24); pauke(L['v7'][0], .5)
a, b = S['nase']; wind(a, b, .04); polka(a, nimmt, .215, [F, B], .75); gleit(nimmt + .05, .4, 420, 880, .04)
x = tt(.14); add(fx, np.sin(2 * np.pi * np.cumsum(260 + 900 * x / .14) / SR) * np.sin(np.pi * x / .14), stummel - .02, .2); knack(stummel, .14)
for i, m in enumerate((65, 69, 72)): add(mus, zupf(m + 5, .6, 6), stummel + .05 + i * .07, .1)
x0 = L['n2'][0] + .2; [add(mus, tuba(m, .3), x0 + i * .36, .15) for i, m in enumerate((46, 45, 44, 41))]; pauke(boese, .9); stich(boese, (50, 56, 62), .09, .45); knack(boese, .1)
grollen(boese + .4, paff_, .08, .9); [add(mus, str_(50 + i, .2, .01, .05), boese + .45 + i * .12, .05 + .008 * i) for i in range(int((paff_ - boese - .5) / .12))]; wusch(paff_ - .42, .44, .34, 5); krach(paff_, 1.1); paff(paff_ + .02, 1.2)
a, b = S['ende']; wind(a, b, .05)
for i, m in enumerate((60, 58, 57, 53)): add(mus, zupf(m, 1., 4), paff_ + .55 + i * .14, .07)
polka(L['v8'][0], still - .05, .215, [F, B], .8); schleich(still, frei2 - .06, .165, SCH, .13); hops(huepf4, .6); hops(huepf5, .8); stich(frei2, (74, 80), .06, .5)
pieps(L['v9'][1] + .15, 1250, .07, .05); hops(huepf6, 1.3); schleich(huepf6 - .1, b, .165, SCH, .13)
for k in ('v1', 'e1', 'v2', 'e2'): wusch(L[k][0] - .3, .22, .035, 5)
for g in gruppen:
    if g.get('ruf') and g['w'][0]['t'] == 'HILFE!': add(fx, zupf(89, .3, 14) + zupf(84, .3, 14), g['s'], .03)
hall = mus.copy()
for i, (d, g) in enumerate(((.029, .28), (.053, .22), (.097, .15), (.17, .1))): n = int(d * SR); hall[n:] += mus[:-n][:, ::(-1 if i % 2 else 1)] * g
echo = np.zeros(N)
for at, s in st: i = int(at * SR); n = min(len(s), N - i); sp[i:i + n] += s[:n]
for k in ('v5',): # Bergecho auf Vronis Rufen
    for d, g in ((.31, .16), (.62, .07)): i0, i1 = int(L[k][0] * SR), int(L[k][1] * SR); j = i0 + int(d * SR); n = min(i1 - i0, N - j); echo[j:j + n] += sp[i0:i0 + n] * g
k = SR // 5; h = np.convolve((np.abs(sp) > .006).astype(float), np.ones(k) / k, 'same'); h = np.convolve(np.clip(h * 3, 0, 1), np.ones(k) / k, 'same')[:, None]
out = np.tanh(hall * 1.1) * .6 * (1 - .74 * h) + np.tanh(fx) * (1 - .66 * h) + (sp * 1.1 + echo)[:, None]
out = np.tanh(out * 1.4); out *= .86 / np.abs(out).max(); f = int(.05 * SR); out[-f:] *= np.linspace(1, 0, f)[:, None]
with wave.open(f'{W}/voiceover.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
O = f'{W}/../../scenes'; json.dump(dict(szenen=szenen, zeilen=zeilen, gruppen=gruppen, marken={k: round(float(v), 3) for k, v in M_.items()}), open(f'{O}/timing-schneemann-ton.json', 'w'), ensure_ascii=False)
json.dump(dict(fps=30, width=1080, height=1920, testStartScene='schneemann', testSeconds=3, scenes=[dict(id='schneemann', seconds=round(D, 4), captions=[])]), open(f'{O}/timing-schneemann.json', 'w'), indent=2)
print('Laenge', round(D, 2), [(z['id'], round(z['s'], 2)) for z in szenen])
