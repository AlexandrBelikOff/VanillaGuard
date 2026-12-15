import { world } from "@minecraft/server";
import { initializeClaimManager } from "./modules/claim_manager.js";

console.warn("[VanillaGuard] Core initialized.");

// First join and respawn
world.afterEvents.playerSpawn.subscribe((event) => {
    const player = event.player;
    const eventType = event.initialSpawn ? "FIRST_JOIN" : "RESPAWN";
    console.warn(`[VanillaGuard][PLAYER] ${player.name} | ${eventType}`);
});

// Player connection
world.afterEvents.playerJoin.subscribe((event) => {
    console.warn(`[VanillaGuard][PLAYER] ${event.playerName} | JOIN`);
});

// Player disconnection
world.afterEvents.playerLeave.subscribe((event) => {
    console.warn(`[VanillaGuard][PLAYER] ${event.playerName} | LEAVE`);
});

// Player death
world.afterEvents.entityDie.subscribe((event) => {
    const entity = event.deadEntity;
    if (entity.typeId !== "minecraft:player") return;
    console.warn(`[VanillaGuard][PLAYER] ${entity.nameTag} | DEATH`);
});

console.warn("[VanillaGuard] Player audit module loaded.");
initializeClaimManager();
