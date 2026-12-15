# VanillaGuard

VanillaGuard is a Vanilla+ project for the official Minecraft Bedrock Dedicated Server.

## Development baseline

- Target server: official Bedrock Dedicated Server 1.26.70.3.
- Script API dependency: `@minecraft/server` 2.11.0.
- Development target: Windows 11; all runtime testing must use a separate BDS test instance.
- Behavior Pack and Resource Pack are maintained as source files in this repository.

## Current implementation status

Implemented:
- Player lifecycle audit logging (join, first spawn/respawn, leave, death).
- Claim Block registration in the Overworld only.
- Stable owner identity using `player.id`.
- One active claim per owner.
- 100×100 claim geometry: X/Z offsets from -50 through +49 from the Claim Block center.
- Euclidean center spacing in X/Z: at least 500 blocks; exactly 500 is allowed.
- Versioned claim storage with validation; malformed or unsupported storage locks claim operations instead of silently resetting data.
- Registered Claim Block can be broken only by its owner; breaking it removes the claim record.
- Invalid Claim Block placements are rolled back after placement and the item is dropped at the player's location. This is not a cancellable pre-placement hook and must be runtime-tested.

Not implemented:
- Protection of the full 100×100 territory against ordinary block placement, breaking, and interactions.
- Complete protection against indirect changes (pistons, hoppers, dispensers, explosions, fluids, and other mechanisms).
- Member invitations, acceptance, membership limits, and revocation.
- Administrative claim recovery and repair tools.
- Anti-dupe or exploit-proof guarantees.

**This build is a Claim Block registration prototype, not a production-ready territory protection system.**

## Development

```powershell
npm.cmd install
npm.cmd run check
```

Only test changes on a separate BDS test server. Do not copy unverified builds to a live world.

## Repository contents

- `behavior_pack/` — Behavior Pack source.
- `resource_pack/` — Resource Pack source.
- `docs/CLAIM_BLOCK_SPEC.md` — confirmed Claim Block rules and remaining decisions.
- `deployment/INSTALL.md` — installation instructions.
- `package.json`, `package-lock.json`, `tsconfig.json` — development configuration.

The official BDS executable, world saves, logs, backups, and generated server data are intentionally excluded.
