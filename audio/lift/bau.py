"""Baut Ton und Zeitplan des Lift-Videos: Dialog (Qwen3-TTS VoiceDesign, Apache 2.0), eigene Musik und Geraeusche.
Eingang: audio/lift/roh/*.wav und zeilen.json. Ausgang: voiceover.wav, scenes/timing-lift(-ton).json"""
import json, os, wave
import numpy as np
W = os.path.dirname(os.path.abspath(__file__)); SR = 48000; rng = np.random.default_rng(5)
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
        ruf = lambda w: w.strip('!.,:?&') in ('Pizza', 'Links') and w[-1] in '!:.,'
        for i, w in enumerate(ws):
            allein = ruf(w)
            if allein and teil: gruppen.append(dict(s=teil[0]['s'], e=zt[i], w=teil)); teil = []
            teil.append(dict(t=w.upper() if allein else w, s=round(zt[i], 3)))
            if allein or len(teil) == 3 or w[-1] in '.!?,:' or i == len(ws) - 1:
                gruppen.append(dict(s=teil[0]['s'], e=round(min(zt[i + 1] if i + 1 < len(ws) else t + d + .15, zt[i] + 1.1), 3), ruf=allein, w=teil)); teil = []
        t += d + z['nach']
    t = round((t + sz['nach']) * 30) / 30; szenen.append(dict(id=sz['id'], s=round(s0, 4), e=round(t, 4)))
D = t; szenen[-1]['e'] += 1; N = int(round(D * SR)); mus, fx, sp = np.zeros((N, 2)), np.zeros((N, 2)), np.zeros(N)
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
polka(S['lifte'][0], S['sessel'][0], .225, [F, F, B, C])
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
def rollen(a, b, g0, g1): d = b - a; q = tt(d); h = g0 + (g1 - g0) * q / d; w = 2 * np.pi * np.cumsum(5 + 3 * q / d) / SR; add(fx, rausch(d, 160) * (.55 + .45 * np.sin(w)) * h * np.minimum(1, q / .06), a, 1.); add(fx, np.sin(2 * np.pi * 44 * q + 1.5 * np.sin(w)) * h * .8 * np.minimum(1, q / .06), a, 1.); add(fx, rausch(d, 6) * h * .22, a, 1.)
# Sessellift: traeumerische Zupfmelodie, die hoeher klettert; dazu Seilrollen
a, b = S['sessel']
for i in range(int((b - a) / .27)): add(mus, zupf([65, 72, 69, 76, 72, 77, 74, 81][i % 8] + min(5, i // 8 * 2), 1.1, 4), a + i * .27, .085, .4 * (-1) ** i)
for i, m in enumerate((53, 58, 60)): add(mus, str_(m, (b - a) / 3 + .1, .3, .3), a + i * (b - a) / 3, .05); add(mus, str_(m + 7, (b - a) / 3 + .1, .3, .3), a + i * (b - a) / 3, .04)
wind(a, b, .035)
for i in range(int((b - a) / 1.1)):
    for j in range(3): add(fx, zupf(40 + j, .12, 30), a + .3 + i * 1.1 + j * .07, .1)
# Gipfel: Wind und boeser Akkord beim Blick nach unten
a, b = S['gipfel']; wind(a, b, .075); h = L['e3'][1] + .12
for m in (38, 50, 53, 56): add(mus, str_(m, b - h + .5, .02, .4), h, .085)
pauke(h, 1.1); pauke(h + .22, .8)
a, b = S['ruf']; [add(mus, str_(m, b - a, .05, .1), a, .05) for m in (50, 57, 62)]
treib(S['sturz'][0], S['kugel'][0], .15, [Dm, B, G, C], 1.1); treib(S['kugel'][0], S['ende'][0], .125, [Dm, [61, 64, 67], [63, 66, 69], [64, 67, 70]], 1.25)
fahrt(S['sturz'][0], S['kugel'][0] - .5, .07, 2.2); krach(S['kugel'][0] - .42, .6); rollen(S['kugel'][0], S['ende'][0] + 1.25, .12, .34); halt = S['ende'][0] + 1.2; krach(halt, .85)
x = tt(.7); add(fx, np.sin(2 * np.pi * np.cumsum(1500 - 1100 * x / .7) / SR) * np.sin(np.pi * x / .7) * .5, S['kugel'][0] - 1.05, .07)
for i, m in enumerate((60, 58, 57, 53)): add(mus, zupf(m, 1., 4), halt + .25 + i * .2, .1)
for i, (m, d) in enumerate(((53, 0), (56, .3), (53, .6))): add(mus, tuba(m - 12, .22), L['v5'][0] - .02 + d, .06)
z = L['e7'][1]
for i, (m, d) in enumerate(((65, 0), (69, .1), (72, .2), (77, .32), (72, .52), (77, .64))): add(mus, zupf(m, .8, 5), z + .5 + d, .12); add(mus, tuba(m - 24, .2), z + .5 + d, .13)
add(fx, zupf(64, .2, 25), z + .33, .25); rollen(z + .4, D, .02, .22)
wusch(S['wahl'][0] - .1); wusch(L['e1'][0] - .2); wusch(L['e1'][1] + .1, .9, .05); wusch(S['ruf'][0] - .15)
for i in range(6): add(fx, rausch(.13, 7) * np.exp(-tt(.13) * 22), L['e1'][1] + .15 + i * .26, .12)
for g in gruppen:
    if g.get('ruf'): add(fx, zupf(89, .3, 14) + zupf(84, .3, 14), g['s'], .03)
hall = mus.copy()
for i, (d, g) in enumerate(((.029, .28), (.053, .22), (.097, .15), (.17, .1))): n = int(d * SR); hall[n:] += mus[:-n][:, ::(-1 if i % 2 else 1)] * g
echo = np.zeros(N)
for at, s in st: i = int(at * SR); n = min(len(s), N - i); sp[i:i + n] += s[:n]
for k in ('v2', 'v3'): # Bergecho auf Vronis Rufen
    for d, g in ((.31, .16), (.62, .07)): i0, i1 = int(L[k][0] * SR), int(L[k][1] * SR); j = i0 + int(d * SR); n = min(i1 - i0, N - j); echo[j:j + n] += sp[i0:i0 + n] * g
k = SR // 5; h = np.convolve((np.abs(sp) > .006).astype(float), np.ones(k) / k, 'same'); h = np.convolve(np.clip(h * 3, 0, 1), np.ones(k) / k, 'same')[:, None]
out = np.tanh(hall * 1.1) * .6 * (1 - .74 * h) + np.tanh(fx) * (1 - .66 * h) + (sp * 1.1 + echo)[:, None]
out = np.tanh(out * 1.4); out *= .86 / np.abs(out).max(); f = int(.4 * SR); out[-f:] *= np.linspace(1, 0, f)[:, None]
with wave.open(f'{W}/voiceover.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
O = f'{W}/../../scenes'; json.dump(dict(szenen=szenen, zeilen=zeilen, gruppen=gruppen), open(f'{O}/timing-lift-ton.json', 'w'), ensure_ascii=False)
json.dump(dict(fps=30, width=1080, height=1920, testStartScene='lift', testSeconds=3, scenes=[dict(id='lift', seconds=round(D, 4), captions=[])]), open(f'{O}/timing-lift.json', 'w'), indent=2)
print('Laenge', round(D, 2), [(z['id'], round(z['s'], 2)) for z in szenen])
