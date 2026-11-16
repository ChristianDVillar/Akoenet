const {
  assertTrustedUploadImageUrl,
  sanitizeMediaUrl,
} = require("../src/lib/sanitize-media-url");

describe("assertTrustedUploadImageUrl", () => {
  test("acepta rutas /uploads propias", () => {
    expect(assertTrustedUploadImageUrl("/uploads/abc123.png")).toBe("/uploads/abc123.png");
  });

  test("acepta URL absoluta cuyo path es /uploads/… y normaliza a path", () => {
    expect(assertTrustedUploadImageUrl("https://cdn.example/uploads/pic.jpg")).toBe(
      "/uploads/pic.jpg"
    );
  });

  test("rechaza URLs externas arbitrarias (ataque con token robado)", () => {
    expect(assertTrustedUploadImageUrl("https://evil.example/spam.png")).toBeNull();
    expect(assertTrustedUploadImageUrl("https://evil.example/uploads/../admin")).toBeNull();
    expect(assertTrustedUploadImageUrl("javascript:alert(1)")).toBeNull();
  });

  test("localhost MinIO se reescribe y sigue siendo trusted", () => {
    const rewritten = sanitizeMediaUrl("http://localhost:9000/bucket/file.webp");
    expect(rewritten).toBe("/uploads/file.webp");
    expect(assertTrustedUploadImageUrl("http://localhost:9000/bucket/file.webp")).toBe(
      "/uploads/file.webp"
    );
  });
});
