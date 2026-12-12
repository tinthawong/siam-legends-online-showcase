# Siam Legends Online

Siam Legends Online is created by Thanakrit Inthawong, founder and lead developer. I design the game and run the live service. The code and the art are built with AI-assisted tools.

A Thai-themed browser MMORPG that runs on desktop and mobile. Click-to-target combat, a tilted top-down view with 8-direction movement, and a fully server-authoritative game world.

This repository is a public copy of the game's source code, published for portfolio viewing. It contains the client, the server, the shared game logic, the content tools and the game art. A small set of parts is withheld or replaced with stubs; see [What is included](#what-is-included) below. See [LICENSE](LICENSE) for terms.

## Technology

| Area | Used |
|---|---|
| Language | TypeScript (client, server and shared game logic) |
| Client | Phaser 3 for the game scene, plain DOM + CSS for the UI, built with Vite |
| Server | Cloudflare Workers API (HTTP + WebSocket entry point) |
| Real-time state | Cloudflare Durable Objects: one room object per map/channel, plus a global hub object for chat, parties, guilds and cross-room events |
| Database | Cloudflare D1 (SQLite), schema managed with SQL migration files |
| Accounts | Supabase Auth (email/password, Google, guest) via `@supabase/supabase-js` |
| Other libraries | `qrcode-generator` |
| Dev tooling | Wrangler, `@cloudflare/workers-types`, TypeScript compiler |
| Content pipeline | Python (Pillow, NumPy, SciPy) for sprite slicing, map assembly and terrain baking; balance numbers exported from a spreadsheet to JSON |

The server code is written against the Workers / Durable Objects / D1 APIs. The same code can also run on a self-hosted Node.js runtime through a small compatibility layer that provides those APIs, without changes to the game code.

## Repository layout

| Folder | Contents |
|---|---|
| `client/` | Game client: Phaser scene, DOM UI, styles, and the public assets (sprites, UI images, map images, fonts) |
| `server/` | Worker entry point and the Durable Object classes (map rooms, hub, events) |
| `shared/` | Code and data used by both sides: formulas, protocol, maps, items, skills, monsters |
| `maps/` | Tiled map sources |
| `migrations/` | D1 schema migrations |
| `tools/` | Content pipeline scripts and automated tests |
| `samples/` | Small self-contained excerpts, each compiling on its own |
| `docs/` | Architecture write-up |

## What is included

Included:

- The full client, server and shared game code, apart from the items listed below
- Game data (items, equipment, cards, skills, monsters, maps, quests)
- Game art that the code references (sprites, UI images, map images)
- Fonts, with their SIL Open Font License files next to them
- Database schema migrations for the game tables
- Content tools and automated tests

Withheld or replaced with stubs that keep the same exports:

- **Payments:** top-up, payment provider integrations, the premium shop and the economy ledger
- **Authentication internals:** token verification, session locking and the referral system
- **Anti-cheat and anti-abuse:** rate limits, message flood guards and chat filtering word lists
- **Administration:** admin HTTP routes, in-game GM commands, moderation tools and staff lists
- **Deployment:** server configuration, secrets, hosting details and deploy scripts
- **Player data:** no player accounts, names or IDs are included
- Database migrations for payment, ledger, admin and account tables
- Audio files and some optional visual assets

Because of these stubs, this copy type-checks but is not a complete running service.

## Stats

All numbers were measured from this repository (non-blank lines, data files excluded).

| Area | Files | Lines |
|---|---:|---:|
| Client (`client/src`) | 437 | 73,791 |
| Server (`server/src`) | 67 | 21,148 |
| Shared game logic (`shared`) | 156 | 15,783 |
| Database migrations (SQL) | 44 | 570 |
| Tools and tests (`tools`) | 591 | 50,103 |

Game content and systems:

- 5 playable classes
- 189 learnable skills across 12 skill paths
- 1,413 item definitions, including 600 pieces of equipment and 167 cards
- 493 monster definitions, 46 of them bosses
- 33 maps
- 44 database tables in the included migrations
- About 480 distinct client/server message types
- 239 automated test files
- About 18,400 image files

## Media

Gameplay videos and reviews of the game by independent YouTube creators:

- Shorty Bluejova: [Siam Legends Online เกมแนว MMO สไตล์ เไธีมไทยยุคโบราณแฟนตาซี มี 4 อาชีพ มีนักมวยด้วยนะ](https://www.youtube.com/watch?v=ohucpA525XI)
- NIT10SOP: [เกม MMORPG ฝีมือคนไทย 100% เนื้อเรื่องดีภาพสวย !!! | Siam Legends Online](https://www.youtube.com/watch?v=8Nd6NZ-GwuA)
- SaMeHo Tv: [Siam Legends Online | เกมคนไทยสร้าง โคตรจะน่าเล่นเลย Bro !!! รีบมาเล่นกันเร็ววววว](https://www.youtube.com/watch?v=w2rSa8WloM0)
- TakoyakiCh: [ลองเกมใหม่ ฝีมือคนไทย สยาม Legends MMORPG ตีมไทย !! [Siam Legends]](https://www.youtube.com/watch?v=l4lqK7kZrE0)
- DirenmaTV: [Siam Legends Online ( สู่จุดสูงสุดของเกมส์ ) ปะทะ บอสเซิพเวอร์ตัวโหด](https://www.youtube.com/watch?v=VdlInPzGivs)
- Peeplay: [เกมใหม่น่าเล่น พรีวิว Siam Legends Online เล่นง่ายเวลาง่ายเพลินๆโครตดี!](https://www.youtube.com/watch?v=_dKktzuXWUw)
- GrizkornCN: [มา.ลอง.เล่น : Siam Legends Online - OBTเเล้วจร้าาา!! ไปสายไหนดี](https://www.youtube.com/watch?v=K26vV7ih94E)
- NotReal XI: [Siam Legends Online - เปิด OBT วันแรก เกม MMO สร้างจากคนไทย! มีแจกของ!](https://www.youtube.com/watch?v=4mmVv6rFnqY)
- เล่นไปเรื่อยX1: [Siam Legends เปิดจริงแล้วลุย นักดาบหัวทอง](https://www.youtube.com/watch?v=qz_UG1-N6sM)

## Architecture

See [docs/architecture.md](docs/architecture.md) for a diagram of how the client, Worker, Durable Objects and D1 connect, and the main design decisions.

## Code samples

Self-contained excerpts from the game, lightly adapted so each file compiles on its own:

| File | What it shows |
|---|---|
| [samples/pathfind.ts](samples/pathfind.ts) | A* on an 8-direction grid with a binary heap, octile heuristic and no corner cutting |
| [samples/tournamentBracket.ts](samples/tournamentBracket.ts) | Seeded single-elimination bracket with automatic byes |
| [samples/partyExp.ts](samples/partyExp.ts) | Deciding which party members share EXP from a kill |
| [samples/sharedBossHp.ts](samples/sharedBossHp.ts) | One boss health pool shared across many channel rooms, with a combined damage ranking |
| [samples/windowDrag.ts](samples/windowDrag.ts) | Draggable, stackable UI windows using pointer events and the CSS `translate` property |

## License

Copyright 2026 Thanakrit Inthawong. All rights reserved. See [LICENSE](LICENSE). Fonts are licensed separately under the SIL Open Font License 1.1.
