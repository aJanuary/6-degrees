# 6 degrees

Connect two movies through the actors they share, before your coins run out.

## Run it

```sh
pnpm install
pnpm dev
```

`pnpm test` runs the tests. `pnpm build` writes a static site to `dist/` that any static host can
serve, including from a subpath.

Pushing to `main` tests, builds and publishes to https://ajanuary.github.io/6-degrees/.

## Refresh the movie data

`public/dataset.json` is a snapshot from TMDB: the 5,000 most-voted movies, excluding
documentaries, with their full casts. The top 500 can be given as a
pair, except a few that connect to too little else, and every pair can be connected with one to three other movies from that 500. No pair has a
shorter route through the less famous movies.

1. Put a TMDB key or read access token in `.env.local` as `TMDB_API_KEY=...`
2. Run `pnpm data:import`

Casts are cached in `.cache/tmdb`, so an interrupted import resumes. Delete that folder to fetch
cast corrections. Changed data discards any run in progress, but personal bests are kept.

## Layout

- `src/game/` holds the rules, search and solver, with no UI code.
- `src/components/` holds the screens.
- `scripts/` builds the dataset.

## Design rules

Each visual device carries one meaning, so check these before adding another.

| Device | Meaning |
| --- | --- |
| Italics, filled marker | A movie. Italic titles are an existing convention. |
| Upright text, hollow marker | An actor |
| Solid rail / dashed rail / no rail | Connected / needs a link here / the gap to close |
| Large type | The question (the given movies) and the budget (coins) |
| Bold price | Raised above the starting price |
| Gold coin after a number | An amount of coins. Sentences use the word instead. |
| Blue | Can be acted on |
| Red | The chain can't be afforded |

- The chain is vertical on every screen because its length and names are unbounded.
- Prices share a right-aligned column of equal-width digits, so they are easy to compare. The total is on the
  submit button, next to the decision it affects.
- Nothing animates. Space is reserved for messages so that controls don't move.
