/**
 * Anti-abuso por cuenta comprometida (patrón Discord: spam a muchos servidores + imágenes).
 * Límites globales por userId (cruzan todos los servidores/canales), no solo por IP o por guild.
 */

const logger = require("./logger");

/** @type {Map<string, { resetAt: number, messages: number, media: number, uploads: number, servers: Set<string>, channels: Set<string> }>} */
const windows = new Map();
/** @type {Map<string, number>} userId -> freezeUntil epoch ms */
const freezes = new Map();

function envInt(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function windowMs() {
  return envInt("ABUSE_WINDOW_MS", 60_000);
}

function freezeMs() {
  return envInt("ABUSE_FREEZE_MS", 15 * 60_000);
}

function getWindow(userId) {
  const now = Date.now();
  const key = String(userId);
  let w = windows.get(key);
  if (!w || w.resetAt <= now) {
    w = {
      resetAt: now + windowMs(),
      messages: 0,
      media: 0,
      uploads: 0,
      servers: new Set(),
      channels: new Set(),
    };
    windows.set(key, w);
  }
  return w;
}

function freezeUser(userId, reason, meta = {}) {
  const until = Date.now() + freezeMs();
  freezes.set(String(userId), until);
  logger.warn(
    {
      event: "account_safety_lock",
      userId,
      reason,
      until: new Date(until).toISOString(),
      ...meta,
    },
    "Account safety lock: send/upload frozen after abuse pattern"
  );
  return until;
}

/**
 * @returns {{ ok: true } | { ok: false, error: string, until?: string, reason?: string }}
 */
function getSafetyLock(userId) {
  const until = freezes.get(String(userId));
  if (!until) return { ok: true };
  if (until <= Date.now()) {
    freezes.delete(String(userId));
    return { ok: true };
  }
  return {
    ok: false,
    error: "account_safety_lock",
    reason: "temporary_send_freeze",
    until: new Date(until).toISOString(),
  };
}

/**
 * Registra un intento de envío (texto y/o imagen) y decide si se permite.
 * @param {{ userId: number|string, serverId?: number|string|null, channelId?: number|string|null, hasMedia?: boolean }} opts
 */
function assertCanSendMessage(opts) {
  const userId = opts.userId;
  const locked = getSafetyLock(userId);
  if (!locked.ok) return locked;

  const w = getWindow(userId);
  w.messages += 1;
  if (opts.hasMedia) w.media += 1;
  if (opts.serverId != null && opts.serverId !== "") w.servers.add(String(opts.serverId));
  if (opts.channelId != null && opts.channelId !== "") w.channels.add(String(opts.channelId));

  const maxMsg = envInt("ABUSE_MSG_PER_WINDOW", 25);
  const maxMedia = envInt("ABUSE_MEDIA_PER_WINDOW", 4);
  const maxServers = envInt("ABUSE_DISTINCT_SERVERS_PER_WINDOW", 3);
  const maxChannels = envInt("ABUSE_DISTINCT_CHANNELS_PER_WINDOW", 8);

  if (w.media > maxMedia) {
    const until = freezeUser(userId, "media_burst", { media: w.media, maxMedia });
    return {
      ok: false,
      error: "account_safety_lock",
      reason: "media_burst",
      until: new Date(until).toISOString(),
    };
  }
  if (w.servers.size > maxServers) {
    const until = freezeUser(userId, "multi_server_burst", {
      servers: w.servers.size,
      maxServers,
    });
    return {
      ok: false,
      error: "account_safety_lock",
      reason: "multi_server_burst",
      until: new Date(until).toISOString(),
    };
  }
  if (w.channels.size > maxChannels) {
    const until = freezeUser(userId, "multi_channel_burst", {
      channels: w.channels.size,
      maxChannels,
    });
    return {
      ok: false,
      error: "account_safety_lock",
      reason: "multi_channel_burst",
      until: new Date(until).toISOString(),
    };
  }
  if (w.messages > maxMsg) {
    const until = freezeUser(userId, "message_burst", { messages: w.messages, maxMsg });
    return {
      ok: false,
      error: "account_safety_lock",
      reason: "message_burst",
      until: new Date(until).toISOString(),
    };
  }

  return { ok: true };
}

/**
 * Subidas HTTP de imagen (antes de persistir el archivo).
 */
function assertCanUpload(userId) {
  const locked = getSafetyLock(userId);
  if (!locked.ok) return locked;

  const w = getWindow(userId);
  w.uploads += 1;
  const maxUploads = envInt("ABUSE_UPLOAD_PER_WINDOW", 6);
  if (w.uploads > maxUploads) {
    const until = freezeUser(userId, "upload_burst", { uploads: w.uploads, maxUploads });
    return {
      ok: false,
      error: "account_safety_lock",
      reason: "upload_burst",
      until: new Date(until).toISOString(),
    };
  }
  return { ok: true };
}

/** Express middleware: requiere auth previa (req.user.id). */
function requireAccountSafeForUpload(req, res, next) {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: "unauthorized" });
  const verdict = assertCanUpload(userId);
  if (!verdict.ok) {
    return res.status(429).json({
      error: verdict.error,
      reason: verdict.reason,
      until: verdict.until,
      message:
        "Envío de imágenes pausado temporalmente por seguridad de la cuenta. Si no fuiste tú, cierra sesiones y cambia la contraseña.",
    });
  }
  return next();
}

function clearAbuseGuardState() {
  windows.clear();
  freezes.clear();
}

module.exports = {
  assertCanSendMessage,
  assertCanUpload,
  getSafetyLock,
  requireAccountSafeForUpload,
  clearAbuseGuardState,
  freezeUser,
};
