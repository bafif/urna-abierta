# Urna Abierta roadmap

[Español](ROADMAP.md)

This is what comes next in Urna Abierta, for the app and for the [roll reader](https://github.com/bafif/urna-abierta-padrones). Every
change that passes the tests [is published](docs/en/releasing.md): what people download is always the latest, and nothing in this list
holds back the rest.

What already works and how it was tested is in [What was tested](docs/en/testing.md).

## Voting day

- [ ] In the reader, picking the review up where it was when the page reloads, and showing separately each row that could not be
      read, to fill it in by hand.

## The party, the installer and the server

- [ ] Each party's tasks, set up when creating it: what each one can do, which one is turned off and which special permission a
      person gets, always with the party's responsibility in plain sight.
- [ ] Asking for the fixed address before writing the text to paste, so that the server starts with it on any cloud.
- [ ] Applying for SignPath's free signature for the Windows installer.

## With real people and devices

The automatic tests run in containers and virtual machines. This adds to them, and anyone can do it:

- [ ] A [drill](docs/en/drill.md) with people, on a computer and on a server.
- [ ] Testing on a real Windows, a real Mac and a real iPhone, and repeating the measurement on a free server.
- [ ] Testing on a real cloud: creating the server, the pasted text, the certificate and the backups in S3 storage.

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
