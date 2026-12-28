#!/bin/sh
# Runs /program on each file /cases/NAME.in, and leaves what it printed in NAME.out and its exit code in
# NAME.code. Then it tries what a file can't show. try-signal.mjs makes the files and judges the results.
set -u

# A folder that's shared with Windows takes far too long for a million small writes.
cp -R /cases /tmp/cases
cd /tmp/cases || exit 2

for file in *.in; do
    name=${file%.in}
    /program < "$file" > "$name.out"
    echo $? > "$name.code"
done

# answers COUNT: waits up to 10 seconds until it has printed that many lines.
answers() {
    waited=0
    until [ "$(wc -l < /tmp/answers)" -ge "$1" ]; do
        [ "$waited" -lt 100 ] || return 1
        sleep 0.1
        waited=$((waited + 1))
    done
}

# Each line is answered as it comes, while the input is still open. A long input takes no more memory.
mkfifo /tmp/pipe
/program < /tmp/pipe > /tmp/answers &
exec 3> /tmp/pipe
if answers 1 && echo 000000000 >&3 && answers 2 && echo 000000000 >&3 && answers 3; then
    echo yes > answers-each-line.result
else
    echo no > answers-each-line.result
fi
cat long.in >&3
answers "$(($(wc -l < long.in) + 3))"
sed -n 's/^VmHWM:[^0-9]*\([0-9]*\) kB$/\1/p' "/proc/$!/status" > memory.result
exec 3>&-

# It stops when nobody reads what it prints, though its input goes on for ever.
yes 000000000 | { timeout 10 /program; echo $? > reader-gone.result; } | head -n 2 > /dev/null

/program < stage-by-stage.in > /dev/full
echo $? > disk-full.result
/program < / > /dev/null
echo $? > unreadable.result

cp ./*.out ./*.code ./*.result /cases/
