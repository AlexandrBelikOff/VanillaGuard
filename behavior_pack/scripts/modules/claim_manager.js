import { ItemStack, world } from "@minecraft/server";

const CLAIM_BLOCK_ID = "vanillaguard:claim_block";
const STORAGE_KEY = "vanillaguard:claims_v1";
const STORAGE_VERSION = 1;
const OVERWORLD_ID = "minecraft:overworld";
const MIN_CENTER_DISTANCE_SQUARED = 500 * 500;

/**
 * @typedef {{
 *   ownerId: string,
 *   ownerName: string,
 *   x: number,
 *   y: number,
 *   z: number,
 *   dimensionId: "minecraft:overworld"
 * }} Claim
 */

/**
 * @typedef {{schemaVersion: number, claims: Claim[]}} ClaimStore
 */

/** @type {ClaimStore | undefined} */
let cachedStore;
/** @type {boolean} */
let storageHealthy = true;

/** @param {unknown} value */
function isClaim(value) {
    if (typeof value !== "object" || value === null) return false;
    const claim = /** @type {Record<string, unknown>} */ (value);

    return typeof claim.ownerId === "string" &&
        claim.ownerId.length > 0 &&
        typeof claim.ownerName === "string" &&
        Number.isInteger(claim.x) &&
        Number.isInteger(claim.y) &&
        Number.isInteger(claim.z) &&
        claim.dimensionId === OVERWORLD_ID;
}

/** @param {unknown} value @returns {value is ClaimStore} */
function isClaimStore(value) {
    if (typeof value !== "object" || value === null) return false;
    const store = /** @type {Record<string, unknown>} */ (value);

    if (store.schemaVersion !== STORAGE_VERSION || !Array.isArray(store.claims)) {
        return false;
    }

    /** @type {Claim[]} */
    const claims = [];
    const owners = new Set();
    const locations = new Set();

    for (const candidate of store.claims) {
        if (!isClaim(candidate)) return false;
        const claim = /** @type {Claim} */ (candidate);
        const locationKey = `${claim.x},${claim.y},${claim.z}`;

        if (owners.has(claim.ownerId) || locations.has(locationKey)) {
            return false;
        }

        owners.add(claim.ownerId);
        locations.add(locationKey);
        claims.push(claim);
    }

    return true;
}

/**
 * Loads persistent data once. Invalid data locks claim mutations rather than
 * silently replacing the saved database with an empty list.
 * @returns {ClaimStore | undefined}
 */
function getStore() {
    if (cachedStore) return cachedStore;

    let raw;
    try {
        raw = world.getDynamicProperty(STORAGE_KEY);
    } catch (error) {
        storageHealthy = false;
        console.warn(`[VanillaGuard][CLAIM][FATAL] Storage read failed: ${error}`);
        return undefined;
    }

    if (raw === undefined) {
        cachedStore = { schemaVersion: STORAGE_VERSION, claims: [] };
        return cachedStore;
    }

    if (typeof raw !== "string") {
        storageHealthy = false;
        console.warn("[VanillaGuard][CLAIM][FATAL] Storage has an unexpected type; claim operations locked.");
        return undefined;
    }

    try {
        const parsed = JSON.parse(raw);
        if (!isClaimStore(parsed)) {
            storageHealthy = false;
            console.warn("[VanillaGuard][CLAIM][FATAL] Storage schema or records are invalid; claim operations locked.");
            return undefined;
        }

        cachedStore = /** @type {ClaimStore} */ (parsed);
        return cachedStore;
    } catch (error) {
        storageHealthy = false;
        console.warn(`[VanillaGuard][CLAIM][FATAL] Storage JSON is corrupt; claim operations locked: ${error}`);
        return undefined;
    }
}

/** @param {ClaimStore} nextStore */
function saveStore(nextStore) {
    if (!storageHealthy) return false;

    try {
        world.setDynamicProperty(STORAGE_KEY, JSON.stringify(nextStore));
        cachedStore = nextStore;
        return true;
    } catch (error) {
        console.warn(`[VanillaGuard][CLAIM][ERROR] Storage write failed: ${error}`);
        return false;
    }
}

/**
 * Checks the Euclidean X/Z distance without a square root.
 * Exactly 500 blocks is permitted.
 * @param {Claim} a
 * @param {number} x
 * @param {number} z
 */
function isTooClose(a, x, z) {
    const dx = a.x - x;
    const dz = a.z - z;
    return dx * dx + dz * dz < MIN_CENTER_DISTANCE_SQUARED;
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {import("@minecraft/server").Dimension} dimension
 * @param {import("@minecraft/server").Block} block
 */
function rejectPlacement(player, dimension, block) {
    try {
        block.setType("minecraft:air");
        dimension.spawnItem(new ItemStack(CLAIM_BLOCK_ID, 1), player.location);
        player.sendMessage("§c[VanillaGuard] Claim Block не установлен: нарушены правила привата.");
    } catch (error) {
        console.warn(`[VanillaGuard][CLAIM][ERROR] Could not roll back rejected placement: ${error}`);
        player.sendMessage("§c[VanillaGuard] Ошибка обработки Claim Block. Сообщите администрации.");
    }
}

export function initializeClaimManager() {
    const store = getStore();
    if (store) {
        console.warn(`[VanillaGuard][CLAIM] STORAGE_READY | CLAIMS=${store.claims.length}`);
    } else {
        console.warn("[VanillaGuard][CLAIM][FATAL] Claim system is read-only/locked until storage is repaired.");
    }

    // Only the owner may break their registered Claim Block.
    world.beforeEvents.playerBreakBlock.subscribe(event => {
        if (event.block.typeId !== CLAIM_BLOCK_ID) return;

        if (!storageHealthy) {
            event.cancel = true;
            event.player.sendMessage("§c[VanillaGuard] Хранилище приватов повреждено. Изменения временно заблокированы.");
            return;
        }

        const current = getStore();
        if (!current) {
            event.cancel = true;
            return;
        }

        const location = event.block.location;
        const claim = current.claims.find(item =>
            item.x === location.x &&
            item.y === location.y &&
            item.z === location.z
        );

        if (claim && claim.ownerId !== event.player.id) {
            event.cancel = true;
            event.player.sendMessage("§c[VanillaGuard] Это Claim Block другого игрока.");
        }
    });

    // Validate and register a Claim Block after vanilla placement.
    // Invalid placements are rolled back because this API version exposes
    // playerPlaceBlock as an after-event, not a cancellable before-event.
    world.afterEvents.playerPlaceBlock.subscribe(event => {
        if (event.block.typeId !== CLAIM_BLOCK_ID) return;

        const { player, block, dimension } = event;
        const location = block.location;

        if (!storageHealthy) {
            rejectPlacement(player, dimension, block);
            return;
        }

        const current = getStore();
        if (!current) {
            rejectPlacement(player, dimension, block);
            return;
        }

        if (dimension.id !== OVERWORLD_ID) {
            rejectPlacement(player, dimension, block);
            player.sendMessage("§c[VanillaGuard] Приват можно создать только в обычном мире.");
            return;
        }

        if (current.claims.some(claim => claim.ownerId === player.id)) {
            rejectPlacement(player, dimension, block);
            player.sendMessage("§c[VanillaGuard] У тебя уже есть активный приват.");
            return;
        }

        if (current.claims.some(claim => isTooClose(claim, location.x, location.z))) {
            rejectPlacement(player, dimension, block);
            player.sendMessage("§c[VanillaGuard] Слишком близко к другому привату. Минимальное расстояние — 500 блоков.");
            return;
        }

        /** @type {Claim} */
        const claim = {
            ownerId: player.id,
            ownerName: player.name,
            x: location.x,
            y: location.y,
            z: location.z,
            dimensionId: OVERWORLD_ID
        };

        const nextStore = {
            schemaVersion: STORAGE_VERSION,
            claims: [...current.claims, claim]
        };

        if (!saveStore(nextStore)) {
            rejectPlacement(player, dimension, block);
            player.sendMessage("§c[VanillaGuard] Не удалось сохранить приват. Размещение отменено.");
            return;
        }

        player.sendMessage("§a[VanillaGuard] Приват зарегистрирован. Территориальная защита пока находится в разработке.");
        console.warn(
            `[VanillaGuard][CLAIM] REGISTERED | ${player.name} | ${player.id} | ` +
            `${location.x},${location.y},${location.z}`
        );
    });

    // Remove the claim record after its owner breaks the marker.
    world.afterEvents.playerBreakBlock.subscribe(event => {
        if (event.brokenBlockPermutation.type.id !== CLAIM_BLOCK_ID) return;
        if (!storageHealthy) return;

        const current = getStore();
        if (!current) return;

        const location = event.block.location;
        const nextClaims = current.claims.filter(claim =>
            !(claim.ownerId === event.player.id &&
              claim.x === location.x &&
              claim.y === location.y &&
              claim.z === location.z)
        );

        if (nextClaims.length === current.claims.length) return;

        if (!saveStore({ schemaVersion: STORAGE_VERSION, claims: nextClaims })) {
            console.warn("[VanillaGuard][CLAIM][FATAL] Marker was broken but claim record could not be saved.");
            return;
        }

        event.player.sendMessage("§e[VanillaGuard] Приват удалён. Ты можешь установить Claim Block заново.");
        console.warn(
            `[VanillaGuard][CLAIM] REMOVED | ${event.player.name} | ${event.player.id} | ` +
            `${location.x},${location.y},${location.z}`
        );
    });

    console.warn("[VanillaGuard][CLAIM] Manager initialized.");
}
