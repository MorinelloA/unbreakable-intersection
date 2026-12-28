# Runbook

## Check a change

1. `npm run check` after every step. It takes about half a minute.
2. `npm run check:full` before a release. It needs Docker, and downloads its four scanners the first time.

If `scan` fails to start, Docker isn't running.

## Check a change under `prover/`

All of these need Docker, and a first run downloads 2.5 GB. Run one at a time.

| Command              | What it does                                                         | Time          |
| -------------------- | -------------------------------------------------------------------- | ------------- |
| `npm run prove`      | Checks every proof and builds `every_case` and `signal`              | 1 minute      |
| `npm run prove:bugs` | Builds 12 planted bugs, which all have to be refused                 | 4 minutes     |
| `npm run try:signal` | Compares `signal` with the JavaScript model on long and odd inputs   | Half a minute |
| `npm run try:verify` | Runs the download's one command on a good copy and on eight bad ones | 7 minutes     |

`prove`, `prove:bugs` and `try:verify` take `-- --save`, which updates `evidence/`. After a change to the controller:

1. Build both browser engines again. A test fails until that's done.
2. `npm run prove -- --save`, then the other three.
3. If the twin's patch no longer fits, `npm run check` says so.

## Backups

There is nothing to back up. The page has no server and no database, and it saves nothing.
