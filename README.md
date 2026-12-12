# Siam Legends Online

A Thai-themed browser MMORPG that runs on desktop and mobile. Click-to-target combat, a tilted top-down view with 8-direction movement, and a fully server-authoritative game world.

This repository is a public showcase. The game's source code is private; here you will find an overview of the technology, measured project statistics, an architecture write-up and a few self-contained code samples.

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

## Stats

All numbers were measured from the source tree (non-blank lines, data files excluded).

| Area | Files | Lines |
|---|---:|---:|
| Client (`client/src`) | 514 | 80,212 |
| Server (`server/src`) | 67 | 22,333 |
| Shared game logic (`shared`) | 157 | 15,862 |
| Database migrations (SQL) | 56 | 817 |
| Tools and tests | 716 | 62,284 |

Game content and systems:

- 5 playable classes
- 189 learnable skills across 12 skill paths
- 1,413 item definitions, including 600 pieces of equipment and 167 cards
- 493 monster definitions, 46 of them bosses
- 33 maps
- 65 database tables
- About 490 distinct client/server message types
- 275 automated test files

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
