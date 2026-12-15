# VanillaGuard

VanillaGuard is a Vanilla+ project for the official Minecraft Bedrock Dedicated Server.

## Current development baseline

- Target server: official Bedrock Dedicated Server 1.26.70.3.
- Script API dependency: `@minecraft/server` 2.11.0.
- Development target: Windows 11; test on a separate BDS test instance.
- Behavior Pack and Resource Pack are maintained as source files in this repository.

## Current prototype status

The repository starts with the existing development prototype. It is **not a production-ready protection system**.

Implemented prototype pieces:
- Player lifecycle audit logging (join, first spawn/respawn, leave, death).
- Experimental Claim Block registration and storage.
- Claim Block resource texture and block definition.

Known limitations:
- Claim Block placement cancellation is not solved. The current interaction event test logs an interaction but does not prevent vanilla placement.
- Claim ownership currently uses player names, not stable player IDs.
- One-claim-per-player, 100x100 protection areas, 500-block spacing, member invitations, and full territory protection are not implemented.
- The prototype must not be treated as an anti-dupe or exploit-proof system.

## Development

Install dependencies:

```powershell
npm.cmd install
npm.cmd run check
```

Only test changes on a separate BDS test server. Do not copy unverified builds to a live world.

## Repository contents

- `behavior_pack/` — Behavior Pack source.
- `resource_pack/` — Resource Pack source.
- `package.json`, `package-lock.json`, `tsconfig.json` — development configuration.

The official BDS executable, world saves, logs, backups, and generated server data are intentionally excluded.
