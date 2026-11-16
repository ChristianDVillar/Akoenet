const {
  assertCanSendMessage,
  assertCanUpload,
  clearAbuseGuardState,
  getSafetyLock,
} = require("../src/lib/account-abuse-guard");

describe("account-abuse-guard", () => {
  beforeEach(() => {
    clearAbuseGuardState();
    process.env.ABUSE_MSG_PER_WINDOW = "5";
    process.env.ABUSE_MEDIA_PER_WINDOW = "2";
    process.env.ABUSE_DISTINCT_SERVERS_PER_WINDOW = "2";
    process.env.ABUSE_DISTINCT_CHANNELS_PER_WINDOW = "3";
    process.env.ABUSE_UPLOAD_PER_WINDOW = "2";
    process.env.ABUSE_FREEZE_MS = "60000";
    process.env.ABUSE_WINDOW_MS = "60000";
  });

  afterEach(() => {
    clearAbuseGuardState();
  });

  test("congela tras ráfaga de mensajes", () => {
    for (let i = 0; i < 5; i += 1) {
      expect(assertCanSendMessage({ userId: 1, serverId: 10, channelId: 100 }).ok).toBe(true);
    }
    const blocked = assertCanSendMessage({ userId: 1, serverId: 10, channelId: 100 });
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toBe("account_safety_lock");
    expect(blocked.reason).toBe("message_burst");
    expect(getSafetyLock(1).ok).toBe(false);
  });

  test("congela si publica en demasiados servidores (cuenta hackeada)", () => {
    expect(assertCanSendMessage({ userId: 2, serverId: 1, channelId: 1 }).ok).toBe(true);
    expect(assertCanSendMessage({ userId: 2, serverId: 2, channelId: 2 }).ok).toBe(true);
    const blocked = assertCanSendMessage({ userId: 2, serverId: 3, channelId: 3 });
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe("multi_server_burst");
  });

  test("congela ráfaga de imágenes", () => {
    expect(assertCanSendMessage({ userId: 3, serverId: 1, channelId: 1, hasMedia: true }).ok).toBe(true);
    expect(assertCanSendMessage({ userId: 3, serverId: 1, channelId: 1, hasMedia: true }).ok).toBe(true);
    const blocked = assertCanSendMessage({ userId: 3, serverId: 1, channelId: 1, hasMedia: true });
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe("media_burst");
  });

  test("congela demasiadas subidas HTTP", () => {
    expect(assertCanUpload(9).ok).toBe(true);
    expect(assertCanUpload(9).ok).toBe(true);
    const blocked = assertCanUpload(9);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe("upload_burst");
  });
});
