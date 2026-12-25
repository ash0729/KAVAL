# Films the scenes named, one after the other. It waits until the computer has room, and tries again when a scene gave up.
# film_all.sh F start patrol ... : F is the temporary folder with these scripts. Run it from the KAVAL folder.
S="$1";shift
PY="${PY:-.venv/Scripts/python.exe}";export PYTHONIOENCODING=utf-8
for n in "$@"; do for go in 1 2 3; do
 powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$S/calm.ps1"
 "$PY" "$S/clips.py" $n > "$S/log_$n.txt" 2>&1; grep -q "STOPPED\|PAGE ERROR\|Traceback" "$S/log_$n.txt" || break
 echo "again $n: $(grep -m1 'STOPPED\|Error' "$S/log_$n.txt" | cut -c1-200)"
done; tail -n 1 "$S/log_$n.txt"; done; echo done
