# Newspaper fonts

Both fonts come from the [google/fonts](https://github.com/google/fonts) repository and are bundled so the theme makes no third-party requests.

| File | Family | Licence | Changes |
|---|---|---|---|
| `fraunces-roman.woff2`, `fraunces-italic.woff2` | Fraunces (variable: weight 100–900, optical size 9–144) | SIL OFL 1.1 (`OFL-Fraunces.txt`) | The "Soft" and "Wonky" axes pinned to 0, subset to Latin, converted to WOFF2 |
| `jetbrains-mono-400.woff2`, `jetbrains-mono-600.woff2` | JetBrains Mono | SIL OFL 1.1 (`OFL-JetBrainsMono.txt`) | Static instances at weight 400 and 600 from the variable font, subset to Latin, converted to WOFF2 |

Sources: `ofl/fraunces/Fraunces[SOFT,WONK,opsz,wght].ttf`, `ofl/fraunces/Fraunces-Italic[SOFT,WONK,opsz,wght].ttf` and `ofl/jetbrainsmono/JetBrainsMono[wght].ttf`.

Made with fonttools:

```sh
fonttools varLib.instancer 'Fraunces[SOFT,WONK,opsz,wght].ttf' SOFT=0 WONK=0 -o roman.ttf
fonttools varLib.instancer 'Fraunces-Italic[SOFT,WONK,opsz,wght].ttf' SOFT=0 WONK=0 -o italic.ttf
fonttools varLib.instancer 'JetBrainsMono[wght].ttf' wght=400 -o mono-400.ttf
fonttools varLib.instancer 'JetBrainsMono[wght].ttf' wght=600 -o mono-600.ttf
pyftsubset <font>.ttf --unicodes="U+0020-007E,U+00A0-00FF,U+0152-0153,U+00B7,U+2013-2014,U+2018-201E,U+2022,U+2026,U+20AC,U+2190-2193" --flavor=woff2 --layout-features='*' --output-file=<name>.woff2
```
