# How the video is made

These scripts film the real app and draw the rest. Copy this folder to a temporary place first, because the pictures take about 3 GB. Call that place `F`, and run everything from the KAVAL folder with its own Python.

1. `F/words.py F/lines.json` writes the spoken lines. Change the words here.
2. `F/tts.ps1 -Dir F -Voice Mark` speaks them with the voice built into Windows.
3. `F/times.py F` finds when each word is said.
4. `bash F/film_all.sh F start patrol complaint website bank unknown money cases watch notice more` films the app, one scene after the other, in about 20 minutes. With `ROUGH=1` in front it makes a quick small version in `F/rough` instead. `bank` opens the real site onlinesbi.sbi. Everything else is practice data. The patrol and the website checks run for real first. The film then shows the same answers, spread over the time it has for them.
5. `F/build.py .` puts the pieces in order.
6. `F/audio.py F/music.wav musiconly`, then `F/audio.py F/full.wav`, and `F/audio.py F/novoice.wav novoice` for the version without a voice.
7. `F/render.py 0 3`, `F/render.py 1 3` and `F/render.py 2 3` together draw all 9,000 pictures in about nine minutes. Run fewer at once when memory is short.
8. `F/avi.py F/full.avi 30 F/full.wav "F/frames/*.jpg"`, then `F/mp4.ps1 -In F/full.avi -Out F/full.mp4 -Mbps 4`.

`still.py` and `sheet.py` make contact sheets for checking.
