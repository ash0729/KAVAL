# How the video is made

The film follows one scam through KAVAL. An officer uses the real app, and after each big step a drawn scene shows what happened inside, in pictures that need no technical knowledge. These scripts film the app and draw the rest.

Copy this folder to a temporary place first, because the pictures take about 3 GB. Call that place `F`, and run everything from the KAVAL folder with its own Python.

1. `F/words.py F/lines.json` writes the spoken lines. Change the words here. Lines that start with `x` belong to the drawn scenes.
2. `F/tts.ps1 -Dir F -Voice Mark` speaks them with the voice built into Windows.
3. `F/times.py F` finds when each word is said. The drawn scenes wait for these words.
4. `F/art.py F/art` makes the pictures and the two codes that the drawn scenes show.
5. `bash F/film_all.sh F patrol file cases` and `bash F/film_all.sh F website bank unknown money notice watch` film the app. Both can run at the same time and need about ten minutes. With `ROUGH=1` in front they make a quick small version in `F/rough` instead. `bank` opens the real site onlinesbi.sbi. Everything else is practice data. The patrol and the website checks run for real first. The film then shows the same answers, spread over the time it has for them.
6. `F/build.py .` puts the pieces in order. A filmed piece is cut in two where `clips.py` says `split`, and a drawn scene goes between. `F/build.py . --rough` uses the quick version.
7. `F/audio.py F/music.wav musiconly`, then `F/audio.py F/full.wav`, and `F/audio.py F/novoice.wav novoice` for the version without a voice.
8. `F/render.py 0 3`, `F/render.py 1 3` and `F/render.py 2 3` together draw all 9,900 pictures in about ten minutes. Run fewer at once when memory is short.
9. `F/avi.py F/full.avi 30 F/full.wav "F/frames/*.jpg"`, then `F/mp4.ps1 -In F/full.avi -Out F/full.mp4 -Mbps 4`.

`film.js` shows the filmed app, the road and the captions. `scenes.js` draws the rest: the opening, the six steps, the eight scenes called "What happened inside", and the end. Numbers in those scenes are real results of this version. Check them again when the app changes.

`still.py` and `sheet.py` make contact sheets for checking.
