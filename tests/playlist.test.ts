import { describe, expect, it } from "vitest";
import { parsePlaylistId, toSourceItem } from "../lib/playlist";

describe("parsePlaylistId", () => {
  it("accepte un lien avec ?si=, une URI ou un ID", () => {
    expect(parsePlaylistId("https://open.spotify.com/playlist/0OwRgqfTGlD1h1hdbmZkYP?si=499ad1dbade94525")).toBe(
      "0OwRgqfTGlD1h1hdbmZkYP",
    );
    expect(parsePlaylistId("spotify:playlist:3jpV53hc0emeHt0eB2wEHQ")).toBe("3jpV53hc0emeHt0eB2wEHQ");
    expect(parsePlaylistId(" 3jpV53hc0emeHt0eB2wEHQ ")).toBe("3jpV53hc0emeHt0eB2wEHQ");
  });
  it("refuse une valeur invalide", () => {
    expect(() => parsePlaylistId("https://example.com")).toThrow();
  });
});

describe("toSourceItem", () => {
  it("lit le nouveau format (item) et l'ancien (track)", () => {
    const t = { uri: "spotify:track:abc", name: "Song", artists: [{ name: "A" }, { name: "B" }] };
    expect(toSourceItem({ item: t })).toEqual({ uri: "spotify:track:abc", name: "Song", artist: "A, B", isLocal: false });
    expect(toSourceItem({ track: t })?.uri).toBe("spotify:track:abc");
  });
  it("repère les fichiers locaux et ignore les titres indisponibles", () => {
    expect(toSourceItem({ is_local: true, item: { uri: "spotify:local:x:y:z:1", name: "Local" } })?.isLocal).toBe(true);
    expect(toSourceItem({ item: null })).toBeNull();
  });
});
