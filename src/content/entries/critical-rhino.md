---
kind: project
number: 11
title: Critical Rhino
summary: A warm color scheme, dark and light, for editors and terminals, generated from one palette, with each color measured for contrast on the surfaces it is drawn on.
repository: https://github.com/matthewaburton/critical-rhino
site: https://mattburton.dev/critical-rhino/
install:
  - name: Visual Studio Marketplace
    url: https://marketplace.visualstudio.com/items?itemName=matthewaburton.critical-rhino
  - name: Open VSX
    url: https://open-vsx.org/extension/matthewaburton/critical-rhino
connects: [12]
---

## problem

A color scheme is usually judged by eye, on one background. A color that reads well there
can fail where it actually lands: on the current line, inside a selection, on a changed
line in a diff.

## approach

Every theme is generated from one palette. Only sixteen base colors and one cyan are entered by hand; every other color is a rule applied to one of them. The readable version
of a color, for example, keeps its chroma and moves its lightness only until it reaches
4.5:1 on every surface code sits on, so a color that already passes comes out unchanged.

Contrast is measured where a color is drawn, on every surface it can land on, from the
background to the selection and the lines of a diff, with translucent colors blended onto
each surface first. Text must reach 4.5:1; what should recede but stay visible, such as
ghost text and gutter marks, must reach 3:1. Each builder refuses to write a theme that
fails, and four audits run the real applications and measure what they draw.

A builder for each tool maps the palette onto that tool's format: Neovim, VS Code and
Cursor, Ghostty, starship, fzf, lazygit, tmux and Claude Code. The scheme's
[own site](https://mattburton.dev/critical-rhino/) shows both variants, and the page itself
is drawn in its colors. The generated themes are committed, so using one needs no build, and
the scripts use nothing but Python's standard library. The base colors come from a scheme I
made in 2011; the rules, the measurements and the themes are new.

## connects to

This site's paper and ink come from its palette, as [](/12/) notes. So do its code colors:
every code block here is a small sample of it, in both themes.
