"""Baut Ton und Zeitplan des Schneeballschlacht-Videos: Dialog (Qwen3-TTS Base, Apache 2.0; Sprachvorbild: synthetische Beispiele aus Kartoffel-TinyVoca von SebastianBodza, CC BY 4.0), eigene Musik und Geraeusche.
Eingang: audio/schlacht/roh/*.wav und zeilen.json. Ausgang: voiceover.wav, scenes/timing-schlacht(-ton).json"""
import json, os, wave
import numpy as np
W = os.path.dirname(os.path.abspath(__file__)); SR = 48000; rng = np.random.default_rng(14)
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
        ruf = lambda w: w.strip('!.,:?&') in ('Ausholen', 'Zielen', 'Werfen', 'Daneben', 'Lauf', 'Ha') and w[-1] in '!:.,'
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
# Zeitmarken der Handlung
W_ = lambda k, i: zeilen[k]['w'][i]
fehler = W_('n1', 7) - .1; treff1 = L['e1'][1] + .62; treff2 = L['e2'][1] + .1; wurf = W_('v3', 6) + .5; plopp = L['v4'][1] + .4
stoss = L['e5'][1] + .05; schnitt = stoss + .8; vorbei = schnitt + .95; himmel = W_('n2', 5) - .12
landet = L['v7'][1] + .5; seite = L['v7'][1] + 2.75; krachen = seite + .8; arm = L['v8'][1] + .45; treff3 = arm + 1.38; heben = L['e7'][1] + 1.35; faellt = L['n3'][1] + .12
M_ = dict(fehler=fehler, treff1=treff1, treff2=treff2, wurf=wurf, plopp=plopp, stoss=stoss, schnitt=schnitt, vorbei=vorbei, himmel=himmel, landet=landet, seite=seite, krach=krachen, arm=arm, treff3=treff3, heben=heben, faellt=faellt)
def paff(at, g=1.): add(fx, rausch(.35, 3) * np.exp(-tt(.35) * 26), at, .5 * g); add(fx, rausch(.5, 22) * np.exp(-tt(.5) * 13), at, .6 * g); x = tt(.25); add(fx, np.sin(2 * np.pi * np.cumsum(90 + 160 * np.exp(-x * 30)) / SR) * np.exp(-x * 18), at, .6 * g)
def schritte(a, b, dt, g):
    i = 0
    while a + i * dt < b: add(fx, rausch(.16, 7 + 4 * (i % 2)) * np.exp(-tt(.16) * 26) * np.minimum(1, tt(.16) / .012), a + i * dt, g, .25 * (-1) ** i); i += 1
def grollen(a, b, g0, g1): d = b - a; q = tt(d); k = g0 + (g1 - g0) * q / d; add(fx, rausch(d, 160) * k * (.7 + .3 * np.sin(2 * np.pi * 3.1 * q)) * np.minimum(1, q / .1) * np.minimum(1, (d - q) / .06), a); add(fx, rausch(d, 26) * k * .35 * np.minimum(1, q / .1) * np.minimum(1, (d - q) / .06), a)
def gleit(at, d, f0, f1, g): x = tt(d); add(fx, np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * x / d) / SR) * np.sin(np.pi * x / d), at, g)
LAUF = np.pi / 14.5
# Auftakt: Verfolgung
a, b = S['start']; grollen(0, b, .45, .8); schritte(0, b, LAUF, .22); treib(0, b, .13, [Dm, B, Dm, [61, 64, 67]], 1.); wusch(fehler - .1, .35, .08)
a, b = S['wette']; wind(a, b, .03); polka(a, treff1 - .62, .215, [F, B], 1.); wusch(treff1 - .36, .36, .16, 3); paff(treff1); add(mus, tuba(41, .4), treff1 + .12, .25)
for i, m in enumerate((60, 64, 67)): add(mus, zupf(m + 5, .5, 8), L['v1'][0] - .1 + i * .07, .1)
polka(L['e2'][0], treff2 - .1, .215, [Dm], .8); wusch(treff2 - .24, .3, .16, 3); paff(treff2, 1.1); add(mus, tuba(38, .45), treff2 + .12, .25); [add(fx, rausch(.1, 9) * np.exp(-tt(.1) * 30), treff2 + .7 + i * .18, .12) for i in range(6)]
a, b = S['lernen']; wind(a, b, .03)
for i in range(3): [add(mus, zupf(m, .5, 9), W_('v3', 4 + i), .08) for m in ([F, B, C][i])]; pauke(W_('v3', 4 + i), .45)
gleit(wurf - .32, .34, 300, 240, .05); wusch(wurf - .08, .6, .17, 3); gleit(wurf, .9, 500, 1700, .05); wusch(wurf + .15, .5, .06, 6)
for i in range(6): add(mus, zupf([65, 64, 62, 64, 65, 64][i], .4, 12), wurf + .95 + i * .34, .07)
gleit(plopp - .75, .75, 1500, 420, .06); paff(plopp, .9); add(mus, tuba(41, .25), plopp + .25, .22); add(mus, tuba(36, .5), plopp + .5, .24)
a, b = S['gross']; gr = L['e4'][1] + .35; grollen(a, gr, .06, .45); schritte(a, gr, np.pi / 7, .2)
i = 0
while a + i * .22 < gr: c = [Dm, B, C, [61, 64, 67]][min(3, i // 4)]; add(mus, tuba(c[i % 2 * 2] - 24, .2), a + i * .22, .2 + .01 * i); add(mus, str_(c[i % 3], .2, .01, .06), a + i * .22, .05 + .004 * i); i += 1
wind(gr, b, .05)
for i, m in enumerate((65, 61, 58)): add(mus, zupf(m, .9, 5), L['v5'][0] + .1 + i * .5, .08)
a, b = S['vorbei']; polka(a, stoss - .1, .2, [F, C], 1.); wusch(stoss - .1, .4, .1); grollen(stoss, schnitt, .2, .7); grollen(schnitt, vorbei + .1, .2, 1.1); wusch(vorbei - .2, .6, .3, 7); grollen(vorbei + .1, vorbei + .7, .5, .05); schritte(vorbei - .58, vorbei - .25, .2, .2); [add(mus, zupf(m, .4, 12), schnitt + .1 + i * .2, .07) for i, m in enumerate((65, 69, 72, 69))]
n0 = L['n2'][0] - .15; grollen(n0, n0 + .85, .5, .6); krach(n0 + .85, .5); gleit(n0 + .88, 1., 260, 1300, .06); wind(himmel, b, .09)
for i, m in enumerate((65, 69, 72, 77, 81, 84)): add(mus, zupf(m, 1.4, 3), himmel + i * .2, .08, .3 * (-1) ** i)
a, b = S['dunkel']; wind(a, L['v7'][0], .05); x0 = L['e6'][0] - .4; d = L['v7'][0] - x0
for m in (38, 45, 51): add(mus, str_(m, d, .9, .1), x0, .1)
gleit(x0 + .3, landet - x0 - .3, 1500, 260, .035); polka(a, x0, .22, [F], .8)
c0 = L['v7'][1] + .05; treib(c0, krachen, .12, [Dm, B, Dm, [61, 64, 67]], 1.2); schritte(c0, krachen, LAUF, .22); krach(landet, .9); grollen(landet + .1, krachen, .5, 1.1); krach(krachen, 1.2); wind(krachen + .6, b, .05)
a, b = S['ende']; wind(a, heben, .035)
for i, m in enumerate((60, 58, 57, 53)): add(mus, zupf(m, 1., 4), a + .1 + i * .22, .09)
for i in range(3): add(fx, rausch(.14, 12) * np.exp(-tt(.14) * 22), arm - .32 + i * .11, .18)
paff(arm, .6); gleit(arm, .2, 300, 800, .06); paff(arm + .55, .8); gleit(arm + .55, .25, 350, 1000, .07); wusch(treff3 - .3, .32, .16, 3); paff(treff3, 1.2)
for i, (m, e) in enumerate(((65, 0), (69, .09), (72, .18), (77, .3))): add(mus, str_(m, .5, .01, .15), L['e7'][0] - .05 + e, .1); add(mus, tuba(m - 12, .25), L['e7'][0] - .05 + e, .1)
x0 = L['e7'][1] + .2; [add(mus, tuba(m, .35), x0 + i * .36, .2) for i, m in enumerate((41, 40, 39))]; gleit(heben, .6, 120, 260, .12); grollen(heben, heben + .6, .15, .4)
for m in (38, 50, 57, 61): add(mus, str_(m, b - heben - .5, .2, .1), heben + .5, .09)
pauke(heben + .58, .9); wusch(faellt, .6, .3, 7); grollen(faellt, b, .3, 1.1)
for k in ('wette', 'lernen', 'gross', 'vorbei'): wusch(S[k][0] - .1)
for g in gruppen:
    if g.get('ruf'): add(fx, zupf(89, .3, 14) + zupf(84, .3, 14), g['s'], .03)
hall = mus.copy()
for i, (d, g) in enumerate(((.029, .28), (.053, .22), (.097, .15), (.17, .1))): n = int(d * SR); hall[n:] += mus[:-n][:, ::(-1 if i % 2 else 1)] * g
echo = np.zeros(N)
for at, s in st: i = int(at * SR); n = min(len(s), N - i); sp[i:i + n] += s[:n]
for k in ('v7',): # Bergecho auf Vronis Rufen
    for d, g in ((.31, .16), (.62, .07)): i0, i1 = int(L[k][0] * SR), int(L[k][1] * SR); j = i0 + int(d * SR); n = min(i1 - i0, N - j); echo[j:j + n] += sp[i0:i0 + n] * g
k = SR // 5; h = np.convolve((np.abs(sp) > .006).astype(float), np.ones(k) / k, 'same'); h = np.convolve(np.clip(h * 3, 0, 1), np.ones(k) / k, 'same')[:, None]
out = np.tanh(hall * 1.1) * .6 * (1 - .74 * h) + np.tanh(fx) * (1 - .66 * h) + (sp * 1.1 + echo)[:, None]
out = np.tanh(out * 1.4); out *= .86 / np.abs(out).max(); f = int(.4 * SR); out[-f:] *= np.linspace(1, 0, f)[:, None]
with wave.open(f'{W}/voiceover.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
O = f'{W}/../../scenes'; json.dump(dict(szenen=szenen, zeilen=zeilen, gruppen=gruppen, marken={k: round(float(v), 3) for k, v in M_.items()}), open(f'{O}/timing-schlacht-ton.json', 'w'), ensure_ascii=False)
json.dump(dict(fps=30, width=1080, height=1920, testStartScene='schlacht', testSeconds=3, scenes=[dict(id='schlacht', seconds=round(D, 4), captions=[])]), open(f'{O}/timing-schlacht.json', 'w'), indent=2)
print('Laenge', round(D, 2), [(z['id'], round(z['s'], 2)) for z in szenen])
