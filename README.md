# mattburton.dev

The source for Matt Burton's site, [mattburton.dev](https://mattburton.dev). It changes
only on a release; the GitHub releases list what each one changed.

- [The roadmap](planning/roadmap.md): principles, phases and decisions.
- [The design notes](docs/design.md): type, color, layout, and the rules behind them.
- [AGENTS.md](AGENTS.md): the rules every change follows.

To build it you need Node 24: run `make setup`, then `make build`. `make` lists every
command.

The site's numbered, cross-referenced form owes a debt to _A Pattern Language_, by
Christopher Alexander, Sara Ishikawa, Murray Silverstein, Max Jacobson, Ingrid Fiksdahl-King
and Shlomo Angel (Oxford University Press, 1977).

The code is under the MIT License ([`LICENSE`](LICENSE)), and the writing is under CC BY 4.0
([`LICENSE-WRITING.md`](LICENSE-WRITING.md), which says what counts as writing). The fonts,
EB Garamond and Red Hat Mono, keep the SIL Open Font License, and GoatCounter's `count.js`,
which counts visits, keeps the ISC License
([`public/goatcounter/ISC.txt`](public/goatcounter/ISC.txt)).
