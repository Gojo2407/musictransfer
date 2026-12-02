/** Fonctions pures sur les playlists Spotify (testables sans réseau). */

/** Accepte un ID, un lien open.spotify.com (avec ou sans ?si=…) ou une URI spotify:playlist:… */
export function parsePlaylistId(input: string): string {
  const s = input.trim();
  const m = s.match(/playlist[/:]([A-Za-z0-9]{10,})/);
  if (m) return m[1];
  if (/^[A-Za-z0-9]{10,}$/.test(s)) return s;
  throw new Error(`Playlist Spotify invalide : ${input}`);
}

export interface SourceItem {
  uri: string;
  name: string;
  artist: string;
  isLocal: boolean;
}

/**
 * Élément renvoyé par GET /playlists/{id}/items.
 * Depuis février 2026 le contenu est dans `item` (avant : `track`) ; on accepte les deux.
 */
export interface RawPlaylistEntry {
  is_local?: boolean;
  item?: RawTrack | null;
  track?: RawTrack | null;
}
interface RawTrack {
  uri?: string;
  name?: string;
  type?: string;
  is_local?: boolean;
  artists?: { name: string }[];
  show?: { name: string };
}

export function toSourceItem(e: RawPlaylistEntry): SourceItem | null {
  const t = e.item ?? e.track;
  if (!t?.uri) return null; // titre supprimé de Spotify ou indisponible
  return {
    uri: t.uri,
    name: t.name ?? "",
    artist: t.artists?.map((a) => a.name).join(", ") ?? t.show?.name ?? "",
    // Les fichiers locaux (spotify:local:…) ne peuvent pas être ajoutés via l'API.
    isLocal: !!(e.is_local || t.is_local || t.uri.startsWith("spotify:local:")),
  };
}
