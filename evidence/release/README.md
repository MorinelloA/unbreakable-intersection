# The release, tried like a stranger would

On December 28, 2026, the packed archive was unpacked into an empty folder, and its README was followed to the letter. `npm run try:release` does all of it again.

| Step                                                         | PowerShell                                 | Ubuntu                                     |
| ------------------------------------------------------------ | ------------------------------------------ | ------------------------------------------ |
| Run `signal` on the sample, in a plain `ubuntu:24.04`        | Every line right                           | Every line right                           |
| The one command, on the download as it is                    | PASS, exit code 0                          | PASS, exit code 0                          |
| With one byte of `signal` changed                            | FAIL, exit code 1: a different program     | FAIL, exit code 1: a different program     |
| With the twin's bug, planted the way the README explains it  | FAIL, exit code 1: Rattle refused this source | FAIL, exit code 1: Rattle refused this source |

- [powershell.txt](powershell.txt) and [ubuntu.txt](ubuntu.txt) have everything that was typed and everything that came back. That was Windows PowerShell 5.1 with Docker Desktop, and Ubuntu 24.04 under WSL2.
- [long-input.txt](long-input.txt) is the unpacked `signal` against the JavaScript model, on a million random lines and on 16 odd inputs.
