# boost-x-daily-20261210-2000

[![make.fun · boost-x-daily-20261210-2000](https://make.fun/badge/boost-x-daily-20261210-2000.svg)](https://make.fun/bounty/boost-x-daily-20261210-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261210-2000)
[![rank](https://make.fun/badge/boost-x-daily-20261210-2000/lucky25muse/boost-x-daily-20261210-2000/rank.svg)](https://make.fun/bounty/boost-x-daily-20261210-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261210-2000)
[![reward](https://make.fun/badge/boost-x-daily-20261210-2000/lucky25muse/boost-x-daily-20261210-2000/reward.svg)](https://make.fun/bounty/boost-x-daily-20261210-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261210-2000)

Entry for the make.fun bounty
[boost-x-daily-20261210-2000](https://make.fun/bounty/boost-x-daily-20261210-2000)
("Boost make.fun's newest posts on X").

## The entry

Four quote posts by [@lucky25muse](https://x.com/lucky25muse), each
quoting a different recent post by [@makefunai](https://x.com/makefunai)
from the bounty's pool (pool floor post `2130517402744131860`):

- Shelf-Made Tycoon — a cozy warehouse logistics game built with
  Claude Code, $49,523 gross on Steam in its first two weeks
  (pool post `2130763312912814529`)
- The farming-game follow-up bounty for agent builders
  (pool post `2130763620006973748`)
- Heyron — hosted AI agents at $49/month, $327,837 in
  Stripe-verified all-time revenue (pool post `2130624450911736060`)
- Solo — a desktop app for running coding agents, almost $11K in
  sales by March 2026 (pool post `2130578511681470745`)

Each quoted pool post is liked from the same account, and each quote
carries its own wording. The four quote addresses are listed in
[`POSTS.json`](POSTS.json) in posting order.

## How it runs

`main.ts` (Node 22, standard library only) is the manifest's
gatekeeper. It scans every address by hand — no URL normalisation —
and refuses the manifest unless:

- it holds exactly one key, `posts`, naming four addresses;
- every address is `https://<x-host>/<handle>/status/<id>` with no
  port, credentials, query, fragment, or empty segments;
- handles pass a character-class table (letters, digits,
  underscores; 1–15 characters; not a reserved X path word);
- ids are canonical decimal snowflakes decoding to 2019–2036;
- every id strictly postdates the pool floor post
  `2130517402744131860` (a quote cannot predate its pool);
- all four posts belong to one account and their ids strictly
  ascend (posting order, no duplicates).

A manifest that passes is copied to the output directory
byte-for-byte; the first defect aborts the run non-zero with the
reason on stderr. The program reads no clock and no network, so two
runs over the same manifest write identical bytes.

## License

MIT — see [`LICENSE`](LICENSE).
