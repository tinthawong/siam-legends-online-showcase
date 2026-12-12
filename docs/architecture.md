# Architecture

```mermaid
flowchart LR
  subgraph Browser
    C["Game client<br/>Phaser 3 + DOM UI"]
  end

  A["Supabase Auth"]

  subgraph Cloudflare
    W["Worker<br/>HTTP API + /ws upgrade"]
    subgraph DO["Durable Objects"]
      R1["MapRoom<br/>map A / channel 1"]
      R2["MapRoom<br/>map B / channel 1"]
      H["ChatHub<br/>chat, party, guild,<br/>cross-room events"]
    end
    D[("D1<br/>SQLite")]
  end

  C -- "sign in" --> A
  C -- "HTTP + access token" --> W
  C -- "WebSocket (game)" --> W
  C -- "WebSocket (chat)" --> W
  W -- "verify token" --> A
  W -- "route by character's map" --> R1
  W --> R2
  W --> H
  R1 <-- "party, guild,<br/>shared boss HP" --> H
  R2 <--> H
  W -- "characters, accounts" --> D
  R1 -- "load / periodic save" --> D
  R2 --> D
  H --> D
```

## How a session works

1. The player signs in with Supabase Auth and the client receives an access token.
2. HTTP requests (character list, character creation, configuration) go to the Worker, which verifies the token before reading or writing D1.
3. The client opens a game WebSocket. The Worker verifies the token, looks up which map the character is on, and forwards the connection to that map's `MapRoom` Durable Object.
4. A second WebSocket connects to the global `ChatHub` Durable Object for chat and social features.
5. When the player walks into a map exit, the room saves the destination to D1, sends a warp message and closes the socket. The client reconnects and the Worker routes it to the destination room.

## Design decisions

- **Server-authoritative.** The client only sends intents (move, attack, use item, buy). Positions, damage, drops and currency are decided on the server.
- **One Durable Object per map.** Each map (and each channel of a busy map) is a single-threaded room that owns its players and monsters and runs a fixed 100 ms game loop. There are no locks and no shared mutable state between rooms.
- **Paths are sent once.** On a move request the server runs A* and broadcasts the path once; clients animate along it locally instead of receiving positions every tick.
- **Combat automation runs on the server.** Auto-attack and auto-potion run inside the room's tick, and only while the player is connected.
- **A hub for anything that crosses rooms.** Chat, parties, guilds and server-wide events (for example a world boss that can be fought from several channels with one shared health bar) go through one hub object that the rooms talk to.
- **D1 is the persistent store, rooms hold live state.** Rooms load a character on join and save on an interval and on leave, so the database is not on the hot path of every action.
- **Shared code for both sides.** Formulas, map data, pathfinding and the message protocol live in a `shared/` folder imported by both the client and the server, so both agree on the rules.
- **Data-driven balance.** Levels, monsters and equipment stats are maintained in a spreadsheet and exported to JSON that the game reads at build time.
- **Portable runtime.** The server code targets the Workers, Durable Objects and D1 APIs. It can also run on a self-hosted Node.js process through a thin layer that implements those same APIs.

## Parts not included in this copy

Token verification in the Worker, admin routes, payment handling, rate limiting, message flood guards and chat filtering are replaced with stubs that keep the same function signatures. The rest of the request flow above is unchanged.
