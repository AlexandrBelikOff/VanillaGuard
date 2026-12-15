# Claim Block — functional specification

Status: design baseline; implementation is not production-ready.

## Confirmed rules

- Claims may be created only in the Overworld (`minecraft:overworld`).
- A Claim Block is the center marker for its claim.
- Each player may own at most one active claim.
- A claim protects a 100 × 100 block area on the X/Z plane and spans the full build height.
- The horizontal distance between claim centers must be at least 500 blocks. A distance of exactly 500 is allowed.
- Claim ownership must be stored using the player's stable API identifier (`player.id`), not the mutable player name.
- The owner may break and relocate their own Claim Block.
- Other players must not be able to break another owner's Claim Block.
- PvP is not disabled by claims; claims protect property and interactions, not player damage.
- Members must accept an invitation before joining a claim; a player may be a member of only one claim; the owner may revoke membership.

## Implementation constraints

- Target baseline: official Bedrock Dedicated Server 1.26.70.3 and `@minecraft/server` 2.11.0.
- Reject claim creation outside `minecraft:overworld`.
- Distance checks are performed in X/Z only; Y does not affect spacing.
- Exactly 500 blocks is valid; values below 500 are invalid.
- Persistent claim data must be versioned and validated. Corrupt or unsupported data must fail closed: do not silently treat it as an empty claim list or overwrite it.
- Do not claim that placement is prevented until a supported, tested pre-placement mechanism exists. In the current API baseline, `playerPlaceBlock` is an after-event, and the previous `playerInteractWithBlock` cancellation test did not stop vanilla placement.

## Decisions still to finalize

- The claim is a 100 × 100 square on the X/Z plane, with offsets from -50 through +49 blocks on each axis relative to the Claim Block center.
- The 500-block spacing check uses Euclidean distance in X/Z: `sqrt((x1-x2)^2 + (z1-z2)^2)`. Exactly 500 is allowed; less than 500 is rejected.
- The supported interaction and world-change protection matrix (containers, doors, redstone, pistons, hoppers, dispensers, explosions, fluids, and other indirect changes) must be verified against the stable API and tested on the isolated BDS test server.

## Current implementation status

Implemented in the current prototype: Overworld-only registration, one active claim per owner using `player.id`, the confirmed 100×100 geometry, Euclidean 500-block spacing, versioned validated storage, owner-only Claim Block breaking, and removal of the claim record when the owner breaks the marker.

Placement rejection currently happens after vanilla placement: the block is set to air and an item is spawned at the player. This is not a cancellable pre-placement mechanism and requires runtime testing. Full territory protection, indirect world-change protection, member management, and exploit prevention are not implemented.
