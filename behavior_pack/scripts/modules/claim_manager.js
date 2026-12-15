import { world, system } from "@minecraft/server";

const CLAIM_BLOCK_ID = "vanillaguard:claim_block";
const STORAGE_KEY = "vanillaguard:claims";

/**
 * @typedef {{owner: string, x: number, y: number, z: number, dimension: string}} Claim
 */

/** @returns {Claim[]} */
function loadClaims() {
    const raw = world.getDynamicProperty(STORAGE_KEY);
    if (typeof raw !== "string" || raw.length === 0) return [];

    try {
        const data = JSON.parse(raw);
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.warn(`[VanillaGuard][CLAIM] Read error: ${error}`);
        return [];
    }
}

/** @param {Claim[]} claims */
function saveClaims(claims) {
    world.setDynamicProperty(STORAGE_KEY, JSON.stringify(claims));
}

/**
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {string} dimension
 */
function findClaim(x, y, z, dimension) {
    return loadClaims().find(claim =>
        claim.x === x &&
        claim.y === y &&
        claim.z === z &&
        claim.dimension === dimension
    );
}

export function initializeClaimManager() {
    system.run(() => {
        console.warn(`[VanillaGuard][CLAIM] STORED_CLAIMS=${loadClaims().length}`);
    });

    // Prevent breaking another player's registered Claim Block
    world.beforeEvents.playerBreakBlock.subscribe(event => {
        if (event.block.typeId !== CLAIM_BLOCK_ID) return;

        const location = event.block.location;
        const claim = findClaim(
            location.x,
            location.y,
            location.z,
            event.dimension.id
        );

        if (claim && claim.owner !== event.player.name) {
            event.cancel = true;
        }
    });

    // Register a placed Claim Block
    world.afterEvents.playerPlaceBlock.subscribe(event => {
        if (event.block.typeId !== CLAIM_BLOCK_ID) return;

        const player = event.player;
        const location = event.block.location;
        const dimension = event.dimension.id;

        const existing = findClaim(
            location.x,
            location.y,
            location.z,
            dimension
        );
        if (existing) return;

        const claims = loadClaims();
        claims.push({
            owner: player.name,
            x: location.x,
            y: location.y,
            z: location.z,
            dimension
        });

        try {
            saveClaims(claims);
            player.sendMessage("§a[VanillaGuard] Claim Block зарегистрирован.");
            console.warn(
                `[VanillaGuard][CLAIM] REGISTERED | ${player.name} | ` +
                `${dimension} | ${location.x},${location.y},${location.z}`
            );
        } catch (error) {
            console.warn(`[VanillaGuard][CLAIM] Save error: ${error}`);
        }
    });

    // Remove the owner's registration after breaking the block
    world.afterEvents.playerBreakBlock.subscribe(event => {
        if (event.brokenBlockPermutation.type.id !== CLAIM_BLOCK_ID) return;

        const location = event.block.location;
        const dimension = event.dimension.id;
        const claims = loadClaims();

        const updated = claims.filter(claim => {
            const sameBlock =
                claim.x === location.x &&
                claim.y === location.y &&
                claim.z === location.z &&
                claim.dimension === dimension;
            return !(sameBlock && claim.owner === event.player.name);
        });

        if (updated.length === claims.length) return;

        try {
            saveClaims(updated);
            console.warn(
                `[VanillaGuard][CLAIM] REMOVED | ${event.player.name} | ` +
                `${dimension} | ${location.x},${location.y},${location.z}`
            );
        } catch (error) {
            console.warn(`[VanillaGuard][CLAIM] Remove error: ${error}`);
        }
    });

    console.warn("[VanillaGuard][CLAIM] Manager initialized.");
}
