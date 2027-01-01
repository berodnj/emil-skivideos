"""Baut Ton und Zeitplan des Rennen-Videos: Dialog (Qwen3-TTS Base, Apache 2.0; Sprachvorbild: synthetische Beispiele aus Kartoffel-TinyVoca von SebastianBodza, CC BY 4.0), eigene Musik und Geraeusche.
Eingang: audio/rennen/roh/*.wav und zeilen.json. Ausgang: voiceover.wav, scenes/timing-rennen(-ton).json"""
import json, os, wave
import numpy as np
W = os.path.dirname(os.path.abspath(__file__)); SR = 48000; rng = np.random.default_rng(9)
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
        ruf = lambda w: w.strip('!.,:?&') in ('los', 'rückwärts', 'Karotte') and w[-1] in '!:.,'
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
# Auftakt: Rueckwaertsfahrt bis "Heute", dann Ruhe am Start
heute = zeilen['n1']['w'][7] - .1; los = zeilen['v2']['w'][6]
treib(0, heute, .14, [Dm, B], 1.); fahrt(0, heute, .09, 2.6); wusch(heute - .2, .4, .08)
wind(heute, S['steht'][0], .035); polka(heute, los - .05, .225, [F, F, B, C])
for i, w in enumerate((3, 5)): pieps(zeilen['v2']['w'][w], 660)
pieps(los, 990, .4, .11); fahrt(los + .1, los + 1.6, .1, 3.5); wusch(los + .05, .7, .1)
# Emil steht: nur Zupfer und Stockklopfen
a, b = S['steht']; wind(a, b, .05); ab_ = L['v3'][1] + .45
for i in range(8): add(mus, zupf([53, 60, 57, 60][i % 4], .6, 9), a + .7 + i * .45, .1)
for i in range(5): add(fx, rausch(.12, 9) * np.exp(-tt(.12) * 24), a + .35 + i * .3, .1)
wusch(ab_, .5, .12); add(fx, rausch(.3, 30) * np.exp(-tt(.3) * 12), ab_, .3)
a, b = S['rueck']; fahrt(ab_ + .2, b, .07, 2.); x = tt(.8); add(fx, np.sin(2 * np.pi * np.cumsum(500 + 500 * np.sin(x * 9)) / SR) * np.sin(np.pi * x / .8), a + .2, .05); polka(a, b, .2, [F, Dm, B, C], 1.05)
a, b = S['vorbei']; fahrt(a, b, .08, 2.4); wusch(a + .5, .8, .12); polka(a, b, .185, [F, B, C, F], 1.15)
a, b = S['schneemann']; zs = a + 1.55; fahrt(a, zs, .09, 2.6); treib(a, zs, .13, [Dm, [61, 64, 67]], 1.15); krach(zs, .8); fahrt(zs + .5, b, .06, 2.6)
x = tt(.5); add(fx, np.sin(2 * np.pi * np.cumsum(300 + 900 * x / .5) / SR) * np.sin(np.pi * x / .5), zs + .55, .06); polka(L['n2'][1] + .1, b, .2, [Dm, B, C, F], .9)
a, b = S['ziel']; zk = L['e5'][1] + .75; fahrt(a, zk, .09, 2.8); treib(a, a + .95, .125, [B, C], 1.1)
for i, m in enumerate((60, 65, 69, 72, 77)): add(mus, str_(m, .9 - i * .08, .01, .2), a + .95 + i * .09, .1); add(mus, tuba(m - 12, .3), a + .95 + i * .09, .1)
for i in range(3): add(fx, rausch(2.4, 5 + i * 4) * (.6 + .4 * np.sin(tt(2.4) * (17 + 5 * i))) * np.minimum(1, tt(2.4) / .3) * np.exp(-tt(2.4) * .9), a + 1., .03)
treib(L['e5'][0], zk, .125, [Dm, [61, 64, 67]], 1.); krach(zk, 1.)
a, b = S['kakao']; wind(a, b, .03)
for i, m in enumerate((60, 58, 57, 53)): add(mus, zupf(m, 1., 4), a + .1 + i * .2, .1)
for i, (m, d) in enumerate(((53, 0), (57, .22), (60, .44))): add(mus, tuba(m - 12, .2), L['e6'][1] + .02 + d, .06)
pl = L['e7'][1] + .5; x = tt(.45); add(fx, np.sin(2 * np.pi * np.cumsum(1300 - 1000 * x / .45) / SR) * np.sin(np.pi * x / .45), pl - .45, .06); add(fx, rausch(.5, 18) * np.exp(-tt(.5) * 9), pl, .5); pauke(pl, .6)
for i, (m, d) in enumerate(((65, 0), (69, .1), (72, .2), (77, .32), (72, .52), (77, .64))): add(mus, zupf(m, .8, 5), pl + .35 + d, .12); add(mus, tuba(m - 24, .2), pl + .35 + d, .13)
for k in ('wette', 'steht', 'vorbei', 'ziel'): wusch(S[k][0] - .1)
M_ = dict(heute=heute, los=los, ab=ab_, rums=zs, krach=zk, platsch=pl)
for g in gruppen:
    if g.get('ruf'): add(fx, zupf(89, .3, 14) + zupf(84, .3, 14), g['s'], .03)
hall = mus.copy()
for i, (d, g) in enumerate(((.029, .28), (.053, .22), (.097, .15), (.17, .1))): n = int(d * SR); hall[n:] += mus[:-n][:, ::(-1 if i % 2 else 1)] * g
echo = np.zeros(N)
for at, s in st: i = int(at * SR); n = min(len(s), N - i); sp[i:i + n] += s[:n]
for k in ('v4', 'v5'): # Bergecho auf Vronis Rufen
    for d, g in ((.31, .16), (.62, .07)): i0, i1 = int(L[k][0] * SR), int(L[k][1] * SR); j = i0 + int(d * SR); n = min(i1 - i0, N - j); echo[j:j + n] += sp[i0:i0 + n] * g
k = SR // 5; h = np.convolve((np.abs(sp) > .006).astype(float), np.ones(k) / k, 'same'); h = np.convolve(np.clip(h * 3, 0, 1), np.ones(k) / k, 'same')[:, None]
out = np.tanh(hall * 1.1) * .6 * (1 - .74 * h) + np.tanh(fx) * (1 - .66 * h) + (sp * 1.1 + echo)[:, None]
out = np.tanh(out * 1.4); out *= .86 / np.abs(out).max(); f = int(.4 * SR); out[-f:] *= np.linspace(1, 0, f)[:, None]
with wave.open(f'{W}/voiceover.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
O = f'{W}/../../scenes'; json.dump(dict(szenen=szenen, zeilen=zeilen, gruppen=gruppen, marken={k: round(float(v), 3) for k, v in M_.items()}), open(f'{O}/timing-rennen-ton.json', 'w'), ensure_ascii=False)
json.dump(dict(fps=30, width=1080, height=1920, testStartScene='rennen', testSeconds=3, scenes=[dict(id='rennen', seconds=round(D, 4), captions=[])]), open(f'{O}/timing-rennen.json', 'w'), indent=2)
print('Laenge', round(D, 2), [(z['id'], round(z['s'], 2)) for z in szenen])
