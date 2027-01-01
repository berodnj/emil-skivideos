# Emil-Skivideos

Animierte Kurzvideos (1080x1920, 30 fps), komplett aus Code mit three.js und Remotion. Figuren, Geschichte und Landschaft sind eigene Entwürfe.

- `scenes/src/lift`: Folge „Der falsche Lift“
- `audio/lift`: Ton, Dialogzeiten und das Skript für den Mix
- `scenes/src/rennen`, `audio/rennen`: Folge „Das Rennen“
- `scenes/src/schlacht`, `audio/schlacht`: Folge „Die Schneeballschlacht“
- Rendern: Actions, Workflow „Render“, 20 Teile parallel, Folge auswählen, Ergebnis als Artefakt `video-<folge>-full`

Stimmen in „Das Rennen“ und „Die Schneeballschlacht“: Qwen3-TTS Base (Apache 2.0), Sprachvorbild sind synthetische Beispiele aus [Kartoffel-TinyVoca-Small](https://huggingface.co/SebastianBodza/Kartoffel-TinyVoca-Small) von SebastianBodza (CC BY 4.0), neu vertont.

Timing-Prinzipien der Bewegungen in „Die Schneeballschlacht“ angelehnt an die make-anim-Methode von fwjelaa (FWJ STUDIOS); der Code ist eigener.
