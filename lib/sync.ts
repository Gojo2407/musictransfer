import { env } from "./env";
import { parsePlaylistId } from "./playlist";
import { getSnapshot, readPlaylist, replacePlaylist } from "./spotify";
import { K, patchState, getState, redis } from "./store";
import type { SyncResult } from "./describe";
export type { SyncResult };

export function sourceId(): string {
  return parsePlaylistId(env("SOURCE_PLAYLIST_ID"));
}
export function targetId(): string {
  return parsePlaylistId(env("SPOTIFY_PLAYLIST_ID"));
}

export async function runSync({ force = false } = {}): Promise<SyncResult> {
  const r = redis();
  if (!(await r.set(K.lock, "1", { nx: true, ex: 120 }))) {
    return { status: "skipped", reason: "Une synchro est déjà en cours." };
  }
  const now = new Date().toISOString();
  try {
    const result = await doSync(force);
    await patchState({ lastCheck: now, lastError: undefined, lastResult: JSON.stringify(result) });
    return result;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await patchState({ lastCheck: now, lastError: msg });
    throw e;
  } finally {
    await r.del(K.lock);
  }
}

async function doSync(force: boolean): Promise<SyncResult> {
  const src = sourceId();
  const dst = targetId();
  if (src === dst) {
    return { status: "skipped", reason: "La playlist source et la playlist miroir sont identiques." };
  }

  const state = await getState();

  // Vérification légère : chaque modification d'une playlist change son snapshot_id.
  let srcSnap: string;
  try {
    srcSnap = await getSnapshot(src);
  } catch (e) {
    await patchState({ sourceOk: false });
    throw e;
  }
  const dstSnap = await getSnapshot(dst);

  // Ni la source ni le miroir n'ont bougé depuis la dernière copie → rien à faire.
  if (!force && state.sourceSnapshot === srcSnap && state.targetSnapshot === dstSnap) {
    await patchState({ sourceOk: true });
    return { status: "unchanged", tracks: state.trackCount ?? 0 };
  }

  let items: Awaited<ReturnType<typeof readPlaylist>>;
  try {
    items = await readPlaylist(src);
  } catch (e) {
    await patchState({ sourceOk: false });
    throw e;
  }

  // Sécurité : une source vide viderait le miroir. On ne le fait que sur demande explicite.
  if (items.length === 0 && !force) {
    await patchState({ sourceOk: true });
    return { status: "skipped", reason: "La playlist source est vide : utilise « Forcer » pour vider aussi le miroir." };
  }

  const uris = items.filter((i) => !i.isLocal).map((i) => i.uri);
  const local = items.filter((i) => i.isLocal).map((i) => ({ title: i.name, artist: i.artist }));

  const newDstSnap = await replacePlaylist(dst, uris);
  await patchState({
    sourceOk: true,
    sourceSnapshot: srcSnap,
    targetSnapshot: newDstSnap,
    lastSync: new Date().toISOString(),
    trackCount: items.length,
    copiedCount: uris.length,
    skipped: local,
  });
  return { status: "synced", tracks: items.length, copied: uris.length, skipped: local.length };
}
