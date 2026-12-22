# rule-22

Elementary cellular automata, rebuilt once a year to see how far the idea and the tools have moved.

| Edition | What it is | Built with |
| --- | --- | --- |
| [2026](editions/2026) | An interactive guide: how rules work, what their numbers mean, the four classes, all 256 rules, 3D scenes and a lab | HTML, TypeScript, Vite, Three.js |
| [2025](editions/2025) | A simulator for all 256 rules | React, Tailwind CSS, Vite |

The newest edition is the front page. Every edition also keeps a permanent address, `/<year>/`.

## Running it

```bash
pnpm install
pnpm dev        # the newest edition
pnpm dev:2025   # an older one
pnpm test       # checks the automata engine
pnpm build      # every edition, gathered into dist/
```

## Adding next year's edition

1. Create `editions/<year>/` with its own `package.json` named `rule-22-<year>`. Any stack works if `build` writes a static site to `dist/`.
2. Make its asset paths relative, because it is served from both `/` and `/<year>/`.
3. Point `dev` and `test` in the root `package.json` at it.

`scripts/assemble.mjs` finds the editions by folder name and makes the latest one the front page. Leave older editions alone, apart from fixes that keep them running.

## 2026 edition

- `src/eca.ts` is the whole subject without any UI: stepping, symmetries, classes and properties. `src/eca.test.ts` checks it against known results.
- `src/models.ts` holds the real-world systems (DNA tiles, ribosomes, lizard skin, heart tissue), with tests in `src/models.test.ts`.
- `src/field.ts` draws 2D histories, one canvas pixel per cell.
- `src/solids.ts` holds the 3D scenes and loads only when one is near the screen.
- `pnpm --filter rule-22-2026 share-card` redraws the social preview (needs Google Chrome).
