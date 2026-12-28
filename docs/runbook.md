# Runbook

Every command here works in PowerShell and in a Linux shell, from the repo's folder. The one exception is `tools/engines/build.sh`, which needs Linux or WSL2.

## Set up

1. Install Node 26 and Docker.
2. `npm ci`
3. `npx playwright install chromium firefox webkit`

## See the page

`npm run preview` builds it and serves it at http://localhost:4173/intersection/, with the same headers as Cloudflare.

To try it on a phone, run `npm run preview -- --ip 0.0.0.0`. On the same Wi-Fi, open the same address with this computer's IP address in place of `localhost`. Windows may ask whether to let it through the firewall, and the phone only gets in if you allow that.

## Check a change

1. `npm run check` after every step. It takes less than a minute.
2. `npm run check:full` before a release or a deploy. It takes about four minutes and needs Docker. On top of the first one it runs the scanners, 24 simulated hours of traffic on each controller, small changes to the checker and the crash test, most of which the tests have to notice, and the page in three browsers.

If `scan` fails to start, Docker isn't running.

## Check a change under `prover/`

All of these need Docker, and a first run downloads 2.5 GB. Run one at a time.

| Command               | What it does                                                           | Time          |
| --------------------- | ---------------------------------------------------------------------- | ------------- |
| `npm run prove`       | Checks every proof and builds `every_case` and `signal`                | 1 minute      |
| `npm run prove:bugs`  | Builds 12 planted bugs, which all have to be refused                   | 4 minutes     |
| `npm run try:signal`  | Compares `signal` with the JavaScript model on long and odd inputs     | Half a minute |
| `npm run try:verify`  | Runs the download's one command on a good copy and on eight bad ones   | 6 minutes     |
| `npm run try:release` | Unpacks the release and follows its README in PowerShell and in Ubuntu | 7 minutes     |

All but `try:signal` take `-- --save`, which updates `evidence/`. After a change to the controller:

1. `tools/engines/build.sh` builds both browser engines again. A test fails until that's done.
2. `npm run prove -- --save`, then the others.
3. If the twin's patch no longer fits, `npm run check` says so.

## Pack a release

1. Give it a new number in `package.json` and in `release/notes.md`.
2. `npm run prove` builds `signal` with every proof on.
3. `npm run pack` puts the archive and its checksum in `release/`. The same files always give the same archive.
4. `npm run try:release -- --save`

The checksum goes in Git, and the archive doesn't.

## Publish for the first time

Keep this order. The page shows "Verify it yourself" only once the release has an address.

**1. The repo.** This makes a public one in your GitHub account and pushes `main`. Five groups of checks run there, the proofs too. `prove:bugs`, `try:verify` and `try:release` only run here.

```sh
gh repo create unbreakable-intersection --public --source . --push
```

**2. The checks.** This waits for them. The proofs take the longest, because the image has to download.

```sh
gh run watch --exit-status
```

Then require them. In the repo's settings, under Rules and Rulesets, add a branch ruleset for the default branch. Turn on "Require status checks to pass" and pick all five. Put yourself on its bypass list, or you can't push to `main` any more.

**3. The release.**

```sh
gh release create v1.0.0 release/signal-1.0.0.tar.gz release/signal-1.0.0.tar.gz.sha256 --title "signal 1.0.0" --notes-file release/notes.md
```

It prints the release's address.

**4. The address.** Put it in `site/release.json`. Then run `npm run check:full`, commit and push.

**5. The page.** If this says that you aren't logged in, `npx wrangler login` first.

```sh
npm run build
npx wrangler deploy
```

**6. The live check.** Wait a minute after the deploy, because some of Cloudflare's machines get the new files later than others. Then this runs all the browser tests on the live page. They also fail if the page asks any other site for something.

```sh
npm run check:live
```

## Publish a change

- **To the page:** `npm run check:full`, then steps 5 and 6.
- **To the download:** pack it, then steps 3 to 6 with the new number. Never swap the file in an old release, since the page quotes its checksum.

## Undo

- **The last deploy:** `npx wrangler rollback` puts the one before it back.
- **The whole page:** `npx wrangler delete` takes it off the site. After the first deploy that's the only way back.

Both leave the rest of the site alone, because the page has a Worker of its own.

## Nothing is added to the page

Cloudflare adds a script that counts visitors to the site's pages. This page has no tracking, so its HTML is sent with `Cache-Control: no-transform`, which tells Cloudflare to leave it alone. If that header ever goes missing, the page's Content-Security-Policy still blocks the script, and the live check fails.

## Backups

There is nothing to back up. The page has no server and no database, and it saves nothing.
