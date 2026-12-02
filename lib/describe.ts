/** Résultat d'une synchro et sa traduction en message lisible (sans dépendance serveur). */
export type SyncResult =
  | { status: "unchanged"; tracks: number }
  | { status: "synced"; tracks: number; copied: number; skipped: number }
  | { status: "skipped"; reason: string };

export type Tone = "ok" | "warn" | "ko" | "idle";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export function describeResult(r: SyncResult): { label: string; text: string; tone: Tone } {
  switch (r.status) {
    case "unchanged":
      return { label: "À jour", tone: "ok", text: `Aucun changement : le miroir est identique à la source (${plural(r.tracks, "titre")}).` };
    case "synced":
      return {
        label: "Synchronisé",
        tone: r.skipped ? "warn" : "ok",
        text:
          `${plural(r.copied, "titre")} copié${r.copied > 1 ? "s" : ""} dans le miroir.` +
          (r.skipped ? ` ${plural(r.skipped, "fichier local")} ignoré${r.skipped > 1 ? "s" : ""}.` : ""),
      };
    case "skipped":
      return { label: "Ignoré", tone: "warn", text: r.reason };
    default:
      // Ancien format enregistré avant le passage Spotify → Spotify
      return { label: "En attente", tone: "idle", text: "Prochaine synchro au prochain passage." };
  }
}

export function parseResult(json?: string): SyncResult | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as SyncResult;
  } catch {
    return null;
  }
}
