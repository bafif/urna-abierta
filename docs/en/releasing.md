# How it is released

[Español](../es/publicar.md) · [Back to the README](../../README.en.md)

Every change that reaches `main` is a version. There is nothing to tag and no date to choose: what the page offers is always the last
change that passed the tests. GitHub Actions does it (`.github/workflows/release.yml`). It runs the tests and builds the files at the same
time, and publishes nothing until both end well:

1. **The tests.** The unit ones, the app and the installer in a browser, and the installation over SSH on two Alpine machines.
2. **The name.** It is the date and a number that always grows, like `v2026.12.27-45`.
3. **The images** of the server and the app, for x86 and ARM, with the version's tag and their attestation. `latest` is not touched
   yet.
4. **A draft release,** a single one for both languages. Its notes say what to download, in Spanish and English
   (`.github/release-notes.md`), above the list of changes GitHub writes.
5. **The installers** for Windows, macOS (Apple and Intel) and Linux (glibc and musl). Each one is unpacked and started as a person would,
   and it has to show its screens and say its version before it is uploaded to the draft, with its SHA-256 and its attestation.
6. **Publishing.** First it checks that the images can be pulled without an account, for both architectures, as every server pulls
   them. Only then does `latest` point to this version, and the release stops being a draft.

If anything fails, the previous version is still the one people download, and the draft is deleted with the next one that comes out. If
two changes in a row finish in another order, the newest one stays.

The published files have names a person recognizes: `urna-abierta-instalador-windows.exe`, `urna-abierta-instalador-mac-apple.zip`,
`urna-abierta-instalador-mac-intel.zip`, `urna-abierta-instalador-linux-x64.tar.gz` (any Linux with glibc 2.28 or newer) and
`urna-abierta-instalador-linux-x64-musl.tar.gz` (Alpine, built in an Alpine container). The macOS and Linux ones are compressed because that
way they keep the permission to run, which the browser drops when it downloads a bare file.

## On each server

A server does not change version by itself. `sudo urna actualizar` looks for the latest one on the releases page, and
`sudo urna actualizar` with the name of a version goes to that one. The earlier ones stay published, so that it can go back.

## If you copy the project to another account

GitHub creates every new package as private, and a server cannot pull a private image. On the first version, step 6 fails with
“cannot be pulled without an account”. It is fixed only once, for each of the two packages:

1. On GitHub, your profile, **Packages**, `urna-abierta-server`.
2. **Package settings**, **Change visibility**, **Public**, and confirm with the package's name.
3. The same with `urna-abierta-web`.
4. On the run that failed, **Re-run failed jobs**.
