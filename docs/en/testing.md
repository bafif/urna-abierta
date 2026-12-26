# What was tested

[Español](../es/pruebas.md) · [Back to the README](../../README.en.md)

These are the tests I ran, what with and what came out. All of them use invented people, except
[text recognition](#text-recognition), which was measured without anyone reading the data. Each section says which command repeats it.

## What is left to test

This needs a cloud account, a public address, another device or real people. Until it is tested, it is not proven:

| What | Why it is missing | What was done meanwhile |
|---|---|---|
| Creating servers on Oracle, AWS and Google | It takes an account on each | Tested against simulations of each API. The AWS signature matches its official test suite |
| Pasting the text when creating a server on a cloud | The same | On every change it is pasted into an Alpine in a container, the way a cloud runs it |
| A Let's Encrypt certificate for an IP | It takes a public address | Caddy understands the configuration. Tested with an internal certificate |
| A real free server | It takes a cloud account | Measured within those limits, on a desktop computer |
| Backups and photos in the S3 of AWS, Oracle or Cloudflare | It takes an account on each | Tested with MinIO, which speaks the same protocol |
| Installing over SSH on Debian, Fedora, Arch or openSUSE | A run on each is still missing | The script covers them. Tested on Alpine and on Ubuntu |
| The installer on Windows and macOS | It takes a computer with each system | On every change, GitHub Actions builds it, unpacks it and starts it on Windows, Linux and both Macs |
| The alert with the app closed | It takes a real phone and a server with HTTPS | On every change, sending it is tested against a simulated service |
| A real iPhone | There is no emulator for Linux | Tested with WebKit, which reproduces neither the installation nor Safari's deletion after inactivity |
| Real people | That is the [drill](drill.md) | Nothing replaces it |

## The whole journey, in the browser

`deploy/e2e.sh` runs on every change against the real containers, on Android Chrome and iPhone WebKit. The longest test is an entire
election: from creating it to erasing the names, with the roll, the tables, each poll watcher with their link, the crossed-out names, the
envelopes, the count, the photo of the sheet and the coordinator's panel.

Others cut the network: the app opens without signal, keeps what was marked on reload, syncs on return, respects another poll watcher's
mark and offers the urgent alert fallback.

WebKit on Linux is not Safari on an iPhone. What is left of that test is in [Testing on a phone](phone-tests.md).

## Sync

- On the crossing out rules: 500 random histories, with operations out of order and repeated, always give the same result.
- Against Postgres: with 12 phones writing at once, a reader never skips an operation.

## Really installing it

`node apps/installer/e2e/servidor.ts` installs over SSH on two Alpine machines in containers. Ubuntu was tested earlier, with the same
checks:

| Check | Result |
|---|---|
| Installs over SSH and starts | Yes |
| Uses the chosen theme, and the first administrator only gets in with the code | Yes |
| The backup lets no name be read, and it downloads from the app | Yes |
| With another key, the backup does not open | Yes |
| Restored on another server, everything is there, with the same sessions and sensitive categories readable | Yes |
| After a reboot, it comes back by itself | Yes |

`deploy/e2e-instalador.sh` goes through the installer's screens in a browser, from the first one to the first administrator in the app.

## An Android phone

`apps/web/e2e-android/check.mjs`, on Chrome in an Android 15 emulator, with the signal cut in airplane mode: 14 of 14.

| Check | Result |
|---|---|
| Opens with no signal, from scratch | Yes, with the 350 people |
| Survives a reboot and moving the clock 9 days ahead | Yes, with data intact |
| With no room, it warns and does not let you cross out. Once freed, everything continues | Yes. The warning goes away by itself in 44 s |
| With little room, but enough (813 MB) | Works normally, with no false alarms |
| When signal returns, everything reaches the server | 26 of 26 operations |
| Crossing out with 350 people and a CPU 6 times slower (median / worst) | 26 ms / 84 ms |
| Crossing out with 5,000 people and a CPU 6 times slower (median / worst) | 35 ms / 77 ms |

**Limits of this test:** an emulator is not an old phone. Without Google services the app could not be installed, and without installing,
Chrome did not protect the storage; even so, it deleted nothing. A full day of battery was not tested either.

## The server with 1 GB

`deploy/measure.sh`, in a pod limited to 1 GB of memory and a quarter of a processor, with Postgres, server and Caddy
inside, real TLS and one connection per phone. Each table has 350 people. Peak hour is 120 votes an hour per table and one
chief per 10 tables, who looks at their panel every 20 seconds. When signal returns, each table sends 100 pending
operations. Afterwards it checks that none is missing or repeated, on a sample of 25 tables.

| Tables | Situation | Response (p95) | Table up to date (p95) | Retries | Lost or duplicated | Peak memory |
|---|---|---|---|---|---|---|
| 100 | Peak hour | 116 ms | | 0 | | 292 MB |
| 100 | Signal returns, spread over 30 s | 194 ms | 0.5 s | 0 | 0 | 325 MB |
| 100 | Signal returns, all at once | 9.1 s | 16 s | 9 | 0 | 372 MB |
| 200 | Peak hour | 107 ms | | 0 | | 453 MB |
| 200 | Signal returns, spread over 30 s | 1.2 s | 2.6 s | 0 | 0 | 461 MB |
| 200 | Signal returns, all at once | 9.9 s | 35 s | 164 | 0 | 463 MB |

At rest it uses 185 MB, and it never ran out of memory in any run. 200 tables returning at the very same instant is the worst possible case,
because real phones spread their wait at random.

A whole processor is enough for more. In an earlier measurement, before the app had login, 500 tables gave 22 ms at peak hour, and
returning all at once they caught up in 11 s, with 507 MB of memory and nothing lost.

**Limits of this measurement:** it ran on a desktop computer limited to that CPU, with no real network latency. It has to
be repeated on a real free server before publishing a capacity figure.

## Text recognition

I tested on two real scanned rolls, of 89 and 56 pages, that share people. As they are independent scans, their errors are
independent too: crossing them measures quality just by counting, without anyone reading the data. Everything ran in a space
with no network access.

| Engine | Documents that match | Names nearly equal (≥90%) | File numbers that match |
|---|---|---|---|
| Tesseract by columns | 90.5% | 88% | 84% |
| RapidOCR in Spanish, cutting each cell down to its ink | **98.4%** | **97.6%** | **96.7%** |

RapidOCR stayed, with an Apache-2.0 license and no system dependencies. Documents that do not match (1.6%) include people
really present in only one roll, so this is a ceiling on the error of both files together.

- **Completeness:** all 145 pages were read. Compared with the numbering of the roll itself, nobody is missing from one and
  1 person is missing from the other.
- **To review:** the reader flags between 13% and 14% of rows, mostly for doubtful file numbers.
- **Still to improve:** names match exactly in 88.6%. Most differences are a single letter, between thin letters such as
  `i`, `l` and `t`.
- **The model** weighs 47 MB. The packaged reader carries it inside, so that reading does not depend on the site it comes from.

A manual check is still missing: this comparison cannot see an error repeated identically in both scans.

## Decisions that came out of these tests

- **With no room, the app does not write.** On a full phone, writing to the database breaks it, and once space is freed it comes back empty,
  without the roll or whatever had not been sent. Without writes, nothing is lost. That is why the app checks for space with a separate
  write, stops crossing out until there is room, and never shows as saved what was not saved.
- **The photo of the sheet is stored on the phone as bytes,** not as a `Blob`: WebKit refuses to store a `Blob` in the
  browser's database.
- **The server remembers sessions and the election's status.** Without that, with login and 200 tables at peak hour, p95
  went from 85 ms to 2.2 s; with it, it stays at 107 ms.
- **A silent table is only flagged while voting is on and if it did not close its day.** Otherwise, at night every table
  would look silent.
- **The single executable is built with Node's official binary, on GitHub Actions.** With the Node some Linux
  distributions package, it crashes with a segmentation fault.
