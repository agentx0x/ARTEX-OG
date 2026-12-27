#!/bin/sh
# ARTEX daemon startup script (Linux/macOS/Docker ENTRYPOINT)
#
# Usage:
#   ./start.sh runs in the foreground (Ctrl-C to stop)
#   nohup ./start.sh >artex.log 2>&1 & background resident
#   ./start.sh -addr :9000 Additional parameters are transparently passed to artex as they are
#
# It only does one thing: run artex, and after the process exits, press the exit code to decide whether to start it again.
#
#   0 User normal stop → exit loop
#   75 The program requests restart → rerun immediately (click "One-click update" or "rollback" on the page)
#   Others Crash → Rerun after retreating (1→2→4…up to 60 seconds)
#
# I deliberately do not do downloading, SHA256 verification or reinstallation here: those logics need to be written in two sets on sh and bat.
# And they are precisely the link that cannot go wrong - once a binary that cannot run is replaced, this script will faithfully
# After repeatedly pulling it up, the user can only go to the machine to save it manually. So the verification/replacement are all left in Go (selfupdate package),
# This is done by artex itself on startup, keeping the script dumb.
set -u

cd "$(dirname "$0")" || exit 1

BIN=./artex
[ -x "$BIN" ] || { echo "[artex] Executable file $BIN not found" >&2; exit 1; }

RESTART_CODE=75
MAX_DELAY=60

child=0
stopping=0

# Forward the stop signal to the artex body.
#
# This is necessary under Docker: docker stop only sends SIGTERM to PID 1 (that is, this script),
# Will not be sent to child processes. If it is not forwarded, artex cannot receive the signal and cannot be shut down gracefully. It will be SIGKILL after 10 seconds.
# A hard kill, and the mission he was running was cut off halfway.
forward() {
	stopping=1
	if [ "$child" -ne 0 ]; then
		kill -TERM "$child" 2>/dev/null || true
	fi
}
trap forward INT TERM

delay=1
while :; do
	"$BIN" "$@" &
	child=$!

	# The signal interrupts wait and causes it to return >128. At this time, the child process is actually still shutting down gracefully.
	# You must wait again to get its real exit code.
	wait "$child"
	code=$?
	if [ "$code" -gt 128 ]; then
		wait "$child"
		code=$?
	fi
	child=0

	if [ "$stopping" -eq 1 ]; then
		echo "[artex] has stopped"
		exit 0
	fi

	case "$code" in
		0)
			echo "[artex] Normal exit"
			exit 0
			;;
		"$RESTART_CODE")
			# Update/rollback ready: artex will complete the reload on boot after re-running (see selfupdate.Bootstrap).
			echo "[artex] Requesting restart (apply new version)…"
			delay=1
			;;
		*)
			echo "[artex] Abnormal exit (code=$code), restart after ${delay}s" >&2
			sleep "$delay"
			delay=$((delay * 2))
			[ "$delay" -gt "$MAX_DELAY" ] && delay=$MAX_DELAY
			;;
	esac
done
