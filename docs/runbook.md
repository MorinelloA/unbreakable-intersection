# Runbook

## Check a change

1. `npm run check` after every step. It takes about ten seconds.
2. `npm run check:full` before a release. It needs Docker, and downloads its four scanners the first time.

If `scan` fails to start, Docker isn't running.

## Backups

There is nothing to back up. The page has no server and no database, and it saves nothing.
