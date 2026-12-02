import { Redis } from "@upstash/redis";

let client: Redis | null = null;
export function redis(): Redis {
  return (client ??= Redis.fromEnv());
}

export const K = {
  refresh: "mt:spotify:refresh",
  access: "mt:spotify:access",
  // v2 : synchro Spotify → Spotify (l'état de l'ancienne version Apple Music est ignoré)
  state: "mt:state:v2",
  lock: "mt:lock",
};

export interface SyncState {
  /** snapshot_id des deux playlists au moment de la dernière copie. */
  sourceSnapshot?: string;
  targetSnapshot?: string;
  /** Dernière lecture de la playlist source : réussie (true) ou en échec (false). */
  sourceOk?: boolean;
  lastCheck?: string;
  lastSync?: string;
  lastResult?: string;
  lastError?: string;
  trackCount?: number;
  copiedCount?: number;
  /** Fichiers locaux de la source, que l'API Spotify ne permet pas de copier. */
  skipped?: { title: string; artist: string }[];
}

export async function getState(): Promise<SyncState> {
  return ((await redis().get<SyncState>(K.state)) ?? {}) as SyncState;
}

export async function patchState(patch: Partial<SyncState>): Promise<void> {
  const cur = await getState();
  await redis().set(K.state, { ...cur, ...patch });
}
