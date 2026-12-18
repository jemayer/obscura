# Kiezkicker fonts

All fonts come from the [google/fonts](https://github.com/google/fonts) repository and are bundled so the theme makes no third-party requests.

| File | Family | Licence | Changes |
|---|---|---|---|
| `anton-regular.woff2` | Anton | SIL OFL 1.1 (`OFL-Anton.txt`) | Subset to Latin (Basic Latin, Latin-1, common punctuation, €, arrows), converted to WOFF2 |
| `special-elite-regular.woff2` | Special Elite | Apache License 2.0 (`LICENSE-SpecialElite.txt`) | Modified: subset to Latin as above, converted to WOFF2 |
| `courier-prime-regular.woff2`, `courier-prime-bold.woff2` | Courier Prime | SIL OFL 1.1 (`OFL-CourierPrime.txt`) | Subset to Latin as above, converted to WOFF2 |
| `StardosStencil-Bold.ttf` | Stardos Stencil | SIL OFL 1.1 with Reserved Font Names (`OFL-StardosStencil.txt`) | None: shipped unmodified, because the licence reserves the font's name for the original |

Subsetting was done with `pyftsubset` (fonttools) using
`--unicodes="U+0020-007E,U+00A0-00FF,U+0152-0153,U+00B7,U+2013-2014,U+2018-201E,U+2022,U+2026,U+20AC,U+2190-2193" --flavor=woff2 --layout-features='*'`.
