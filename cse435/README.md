# CSE 435 Automata Lab

Nine self-contained HTML pages: an interactive companion to Formal Languages and Automata at
Akdeniz University. No build step, no dependencies, no server-side anything.

| File | What it does |
|---|---|
| `index.html` | Hub: the four parts of the course, tool cards, and the week-by-week schedule from your syllabus. |
| `dfa.html` | **DFA builder** — draw or type a machine, step a string through it, enumerate the whole language up to a length, and get told when δ is not total. |
| `nfa.html` | **NFA builder** — ε-moves, the active *set* of states, and the subset construction revealed one row at a time, then handed off to the DFA page. |
| `regex.html` | Regular expression → Thompson NFA → determinised DFA, with the parse tree and a live matcher. |
| `pumping.html` | The pumping lemma as a game, in **both** the regular (`xyz`) and context-free (`uvxyz`) modes. The adversary plays optimally; winning prints the written proof. |
| `cfg.html` | **Grammar workbench** — derivations, parse trees, live ambiguity detection, Chomsky normal form in its four steps. |
| `pda.html` | **PDA builder** — every nondeterministic branch searched, the accepting computation stepped through, the stack drawn as it grows. |
| `tm.html` | **Turing machine lab** — tape and head, deciders for 0ⁿ1ⁿ and 0^(2ⁿ), a busy beaver, and one machine that never halts. |
| `complexity.html` | SAT: verify instantly, then watch brute force double with each variable. Plus 3SAT → CLIQUE drawn as a graph. |

## Hosting

Copy the nine `.html` files anywhere:

* a folder on the department web server,
* GitHub Pages (drop them in the repo root, enable Pages),
* a USB stick — double-click `index.html`,
* a single page attached to a Teams message; each one works entirely alone.

The only network request any page makes is to Google Fonts. Block it, or be offline, and the pages
fall back to system fonts and behave identically.

Nothing is collected or uploaded. The only things written to the browser are the light/dark
preference and a one-shot handoff of a generated machine from the NFA page to the DFA page.

## Editing

`_source/` holds the pieces these pages were assembled from, so you do not have to edit nine copies
of the same CSS.

    _source/src/parts/core.css    design tokens and every component
    _source/src/parts/core.js     theme switch and small helpers
    _source/src/parts/graph.js    the canvas state-diagram renderer / editor
    _source/src/parts/fa.js       finite-automaton spec parsing, simulation, subset construction
    _source/src/parts/re.js       regular-expression parsing and Thompson's construction
    _source/src/parts/cfg.js      grammars, derivation search, CNF conversion
    _source/src/parts/pda.js      PDA parsing and the configuration search
    _source/src/parts/tm.js       Turing machine parsing and stepping
    _source/src/parts/sat.js      CNF, brute force, and the CLIQUE reduction
    _source/src/pages/*.html      one fragment per page
    _source/build.py              inlines the parts into the standalone pages

Rebuild with:

    cd _source && python3 build.py      # writes ../site/*.html

Each page fragment starts with three comments that the build reads:

    <!--TITLE: DFA builder-->
    <!--DESC: one sentence for the meta description-->
    <!--NEEDS: graph,fa-->

`NEEDS` lists which `parts/*.js` files get inlined. `core.css` and `core.js` always are.

## Changing the course details

The nav, the page list and the schedule live in two places:

* `_source/build.py` — the `NAV` list controls the nav bar on every page.
* `_source/src/pages/index.html` — the weekly table.

## Adding a tool

Copy an existing fragment in `_source/src/pages/`, add it to `NAV` in `build.py`, and rebuild. The
machine-diagram canvas, the spec parsers and every UI component are already available to it.
