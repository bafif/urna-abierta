# Urna Abierta roadmap

[Español](ROADMAP.md)

This is what comes next in Urna Abierta, in order, for the app and for the
[roll reader](https://github.com/bafif/urna-abierta-padrones). First, a drill with real people. With what it shows, the first
version to download. Only then, larger elections.

What already works and how it was tested is in [What was tested](docs/en/testing.md).

## First, the drill

It is two runs with an invented roll: one on a computer, with each person on their phone, and another on a free server, which
ends by deleting it and restoring the backup. What gets tested is in [Drill](docs/en/drill.md). These improvements go first,
because they change paths the drill uses:

- [ ] Moving a poll watcher who already prepared their table to another one, with their phone switching to the new roll by
      itself.
- [ ] Opening at once with bad signal, with what the phone already has saved and without waiting for the network.
- [ ] Recognizing a table by its identifier when the roll is uploaded again, even if its name was changed.
- [ ] Recording on the right day the envelopes that are counted after midnight.
- [ ] Entering the count of a table that was left without a poll watcher.
- [ ] A clearer start for poll watchers with an iPhone, where the app is better installed before starting.
- [ ] Several people getting in at once from the same network, as happens in a school with wifi.
- [ ] Installing again on the same server and having it take the new settings.
- [ ] In the reader, picking the review up where it was when the page reloads, and showing separately each row that could not be
      read, to fill it in by hand.

## Then, the first version to download

- [ ] A trial version that does not show as the latest, to rehearse with the same thing that will be published.
- [ ] Each party's tasks, set up when creating it: what each one can do, which one is turned off and which special permission a
      person gets, always with the party's responsibility in plain sight.
- [ ] The reader, with its tests run before each version.
- [ ] The installer for Alpine, built and started on every change, like the others.
- [ ] Testing on a real Windows, a real Mac and a real iPhone, and repeating the measurement on a free server.
- [ ] Testing on a real cloud: creating the server, the pasted text, the certificate and the backups in S3 storage.
- [ ] Asking for the fixed address before writing the text to paste, so that the server starts with it on any cloud.
- [ ] Warning in `urna estado` when the certificate is about to expire.
- [ ] Applying for SignPath's free signature for the Windows installer.

Before it is used in a real election, a lawyer reads the license and the [legal notice](LEGAL.en.md).

## Under study

- Loading the traffic light from a spreadsheet.
- National elections: a single day, thousands of tables and a different count.
- Other countries, with their document, their phones and their time zone.
- Reading a difficult roll with your own artificial intelligence, from the screens of the reader and the installer. From the
  terminal [it already works](https://github.com/bafif/urna-abierta-padrones/blob/main/docs/own-ai.md).

## What it is made for today

It assumes an Argentine election: documents of 7 or 8 digits, and Argentina's phones and time. The reader works with printed
rolls, with a table with lines or with a heading it recognizes; it does not read handwriting.
