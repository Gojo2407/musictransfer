import type { ReactNode } from "react";
import { CheckIcon, CrossIcon, ExternalIcon, MirrorIcon, MusicNote, SpotifyIcon } from "@/components/icons";
import { isLoggedIn } from "@/lib/auth";
import { describeResult, parseResult, type Tone } from "@/lib/describe";
import { parsePlaylistId } from "@/lib/playlist";
import { isConnected } from "@/lib/spotify";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";

const fmt = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })
    : "Jamais";

/** ID de playlist depuis une variable d'environnement, ou null si absente / invalide. */
function playlistFromEnv(name: string): string | null {
  const v = process.env[name];
  if (!v) return null;
  try {
    return parsePlaylistId(v);
  } catch {
    return null;
  }
}

const spotifyUrl = (id: string) => `https://open.spotify.com/playlist/${id}`;

function Header() {
  return (
    <header className="header">
      <div className="brand-mark" aria-hidden="true">
        <SpotifyIcon size={28} />
        <SpotifyIcon size={28} circle="#0b0b0d" bars="#1ed760" />
      </div>
      <div>
        <h1>Music Tracker</h1>
        <p className="sub">Ta playlist Spotify, recopiée dans son miroir toutes les 10 minutes.</p>
      </div>
    </header>
  );
}

function ConnectionTile(props: {
  name: string;
  ok: boolean;
  okLabel?: string;
  koLabel?: string;
  logo: ReactNode;
  detail: string;
  action: ReactNode;
}) {
  return (
    <div className="conn">
      <div className={`conn-box ${props.ok ? "is-ok" : "is-ko"}`}>
        {props.logo}
        <span className="conn-badge" aria-hidden="true">
          {props.ok ? <CheckIcon /> : <CrossIcon />}
        </span>
      </div>
      <div className="conn-text">
        <strong>{props.name}</strong>
        <span className={props.ok ? "ok-text" : "ko-text"}>
          {props.ok ? (props.okLabel ?? "Connecté") : (props.koLabel ?? "Non connecté")}
        </span>
        <span className="muted small">{props.detail}</span>
      </div>
      {props.action}
    </div>
  );
}

function Album(props: {
  variant: "source" | "mirror";
  href?: string;
  title: string;
  caption: string;
  children: ReactNode;
}) {
  const body = (
    <>
      <div className={`cover cover-${props.variant}`}>
        <span className="cover-art">{props.children}</span>
        <span className="cover-title">{props.title}</span>
      </div>
      <span className="album-caption">
        {props.caption}
        {props.href && <ExternalIcon />}
      </span>
    </>
  );
  return props.href ? (
    <a className={`album album-${props.variant}`} href={props.href} target="_blank" rel="noreferrer">
      {body}
    </a>
  ) : (
    <div className={`album album-${props.variant} is-empty`}>{body}</div>
  );
}

function Stat({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {children}
    </div>
  );
}

function NoteArt() {
  return (
    <svg width="72" height="72" viewBox="0 0 48 48" aria-hidden="true">
      <MusicNote color="#fff" />
    </svg>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; login?: string }>;
}) {
  const { msg, login } = await searchParams;

  if (!(await isLoggedIn())) {
    // Messages fixes : le paramètre d'URL n'est jamais affiché tel quel avant connexion.
    const loginError =
      login === "locked"
        ? "Trop d'essais. Réessaie dans 15 minutes."
        : login === "failed"
          ? "Mot de passe incorrect."
          : null;
    return (
      <main className="narrow">
        <Header />
        <form className="card login" method="post" action="/api/login">
          {loginError && <p className="login-error">{loginError}</p>}
          <label htmlFor="password">Mot de passe</label>
          <div className="row">
            <input id="password" type="password" name="password" required autoFocus />
            <button className="btn btn-primary" type="submit">
              Entrer
            </button>
          </div>
        </form>
      </main>
    );
  }

  const [spotifyOk, state] = await Promise.all([isConnected(), getState()]);

  const sourceId = playlistFromEnv("SOURCE_PLAYLIST_ID");
  const targetId = playlistFromEnv("SPOTIFY_PLAYLIST_ID");
  // Vert si la source est configurée, que Spotify est relié et que la dernière lecture n'a pas échoué.
  const sourceOk = !!sourceId && spotifyOk && state.sourceOk !== false;
  const mirrorOk = !!targetId && spotifyOk;

  const result = parseResult(state.lastResult);
  const summary: { label: string; text: string; tone: Tone } = state.lastError
    ? { label: "Erreur", text: state.lastError, tone: "ko" }
    : result
      ? describeResult(result)
      : { label: "En attente", text: "Aucune synchro pour le moment.", tone: "idle" };

  const pct =
    state.trackCount && state.copiedCount !== undefined
      ? Math.round((state.copiedCount / state.trackCount) * 100)
      : null;

  return (
    <main>
      <Header />

      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}

      {/* Connexions */}
      <section className="card" aria-labelledby="conn-title">
        <h2 id="conn-title">Connexions</h2>
        <div className="conn-grid">
          <ConnectionTile
            name="Playlist source"
            ok={sourceOk}
            okLabel="Lue"
            koLabel="Inaccessible"
            logo={<SpotifyIcon size={56} />}
            detail={
              !sourceId
                ? "SOURCE_PLAYLIST_ID manquant ou invalide dans Vercel."
                : !spotifyOk
                  ? "Connecte Spotify pour lire la playlist."
                  : state.sourceOk === false
                    ? "Lecture impossible : la playlist doit appartenir au compte connecté."
                    : "Celle que tu modifies."
            }
            action={
              sourceId ? (
                <a className="btn" href={spotifyUrl(sourceId)} target="_blank" rel="noreferrer">
                  Ouvrir la source <ExternalIcon />
                </a>
              ) : (
                <span className="btn is-disabled">À configurer dans Vercel</span>
              )
            }
          />
          <ConnectionTile
            name="Playlist miroir"
            ok={mirrorOk}
            logo={<MirrorIcon size={56} />}
            detail={
              !targetId
                ? "SPOTIFY_PLAYLIST_ID manquant ou invalide dans Vercel."
                : spotifyOk
                  ? "Mise à jour automatiquement, rien à gérer."
                  : "Relie ton compte Spotify pour autoriser la copie."
            }
            action={
              <a className={`btn ${spotifyOk ? "" : "btn-primary"}`} href="/api/auth/login">
                {spotifyOk ? "Reconnecter Spotify" : "Connecter Spotify"}
              </a>
            }
          />
        </div>
      </section>

      {/* Les deux albums qui s'échangent des CD */}
      <section className="exchange" aria-label="Playlists">
        <Album variant="source" href={sourceId ? spotifyUrl(sourceId) : undefined} title="Source" caption="Tu la gères">
          <NoteArt />
        </Album>
        <div className="lane" aria-hidden="true">
          <span className="disc disc-a" />
          <span className="disc disc-b" />
        </div>
        <Album variant="mirror" href={targetId ? spotifyUrl(targetId) : undefined} title="Miroir" caption="Copie automatique">
          <SpotifyIcon size={72} circle="#1ed760" bars="#0b0b0d" />
        </Album>
      </section>

      {/* État */}
      <section className="card" aria-labelledby="state-title">
        <div className="card-head">
          <h2 id="state-title">État</h2>
          <span className={`pill pill-${summary.tone}`}>{summary.label}</span>
        </div>
        <p className={`summary summary-${summary.tone}`}>{summary.text}</p>

        <div className="stats">
          <Stat label="Dernière vérification" value={fmt(state.lastCheck)} />
          <Stat label="Dernière synchro" value={fmt(state.lastSync)} />
          <Stat
            label="Titres copiés"
            value={state.trackCount !== undefined ? `${state.copiedCount ?? 0} / ${state.trackCount}` : "—"}
          >
            {pct !== null && (
              <span className="meter" role="img" aria-label={`${pct} %`}>
                <span style={{ width: `${pct}%` }} />
              </span>
            )}
          </Stat>
        </div>

        <div className="row actions">
          <form method="post" action="/api/sync">
            <button className="btn btn-primary" type="submit" disabled={!spotifyOk}>
              Synchroniser maintenant
            </button>
          </form>
          <form method="post" action="/api/sync">
            <input type="hidden" name="force" value="1" />
            <button className="btn" type="submit" disabled={!spotifyOk}>
              Forcer la réécriture
            </button>
          </form>
        </div>
      </section>

      {!!state.skipped?.length && (
        <section className="card" aria-labelledby="sk-title">
          <div className="card-head">
            <h2 id="sk-title">Fichiers locaux non copiés</h2>
            <span className="pill pill-warn">{state.skipped.length}</span>
          </div>
          <p className="muted small">Spotify ne permet pas d'ajouter des fichiers locaux à une playlist via son API.</p>
          <ul className="tracklist">
            {state.skipped.map((t, i) => (
              <li key={i}>
                <span>{t.title}</span>
                <span className="muted">{t.artist}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
