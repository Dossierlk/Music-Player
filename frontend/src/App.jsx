import { useEffect, useMemo, useState } from "react";
import {
  AudioLines, Search, Home, Library, Heart, Play, Pause, SkipBack, SkipForward,
  Shuffle, Repeat, Volume2, MoreHorizontal, ChevronDown, ChevronLeft, ListMusic,
  Sun, Moon, X, Users, Disc
} from "lucide-react";

const FALLBACK_RGB = [120, 110, 200];
const DISCOGRAPHY_ORDER = ["Albums", "EPs", "Singles", "Compilations", "Live", "Other"];
const GENRES = [
  { name: "Pop", query: "Blinding Lights", color: "cover-violet" },
  { name: "Hip-hop", query: "Lose Yourself", color: "cover-orange" },
  { name: "Rock", query: "Hotel California", color: "cover-red" },
  { name: "Electronic", query: "Midnight City", color: "cover-blue" },
  { name: "Soul & R&B", query: "Nights", color: "cover-pink" },
  { name: "Classic", query: "Bohemian Rhapsody", color: "cover-sand" }
];

// Client-side memo so moving between pages never refetches the same data.
const memo = new Map();
async function getJSON(url, signal) {
  if (memo.has(url)) return memo.get(url);
  const response = await fetch(url, { signal });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  memo.set(url, data);
  return data;
}

function lighten([r, g, b], amount) {
  return [r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount].map(Math.round);
}

// Average colour of the cover's saturated pixels. Returns null if the image can't be read.
function sampleCover(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < data.length; i += 4) {
          const max = Math.max(data[i], data[i + 1], data[i + 2]);
          const min = Math.min(data[i], data[i + 1], data[i + 2]);
          if (max - min < 30 || max < 40) continue;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
        }
        resolve(n ? [r / n, g / n, b / n].map(Math.round) : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Site-wide colour: CSS variables that retint the whole app to the current cover.
function useCoverTheme(image) {
  const [rgb, setRgb] = useState(null);
  useEffect(() => {
    let active = true;
    if (!image) { setRgb(null); return undefined; }
    sampleCover(image).then(color => { if (active) setRgb(color); });
    return () => { active = false; };
  }, [image]);
  const base = rgb || FALLBACK_RGB;
  const soft = lighten(base, 0.45);
  return {
    "--accent": `rgb(${lighten(base, 0.25).join(",")})`,
    "--accent-soft": `rgba(${base.join(",")},.22)`,
    "--glow": `rgba(${base.join(",")},.62)`,
    "--glow-2": `rgba(${soft.join(",")},.30)`
  };
}

function groupReleases(list) {
  const groups = Object.fromEntries(DISCOGRAPHY_ORDER.map(name => [name, []]));
  for (const release of list) {
    const secondary = release.secondaryTypes || [];
    if (secondary.includes("Compilation")) groups.Compilations.push(release);
    else if (secondary.includes("Live")) groups.Live.push(release);
    else if (release.primaryType === "Album") groups.Albums.push(release);
    else if (release.primaryType === "EP") groups.EPs.push(release);
    else if (release.primaryType === "Single") groups.Singles.push(release);
    else groups.Other.push(release);
  }
  return groups;
}

const initials = (name = "") =>
  name.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "♪";

function Artwork({ color, image, className = "", label }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const showImage = image && image !== failedUrl;
  return (
    <div className={`artwork ${color || "cover-night"} ${className}`}>
      {showImage
        ? <img src={image} alt="" loading="lazy" decoding="async" onError={() => setFailedUrl(image)} />
        : <span className="artwork-mark">{label || "♪"}</span>}
    </div>
  );
}

function Shelf({ title, action, onAction, children }) {
  return (
    <section className="shelf-section">
      <header className="shelf-head">
        <h2>{title}</h2>
        {action && <button className="link-btn" onClick={onAction}>{action}</button>}
      </header>
      <div className="shelf">{children}</div>
    </section>
  );
}

// Card used in shelves and grids: square art, title, subtitle. Round variant for artists.
function MediaCard({ image, color, title, subtitle, onClick, round = false, label }) {
  return (
    <button className={round ? "media-card round" : "media-card"} onClick={onClick}>
      <div className="media-art"><Artwork color={color} image={image} label={label} /></div>
      <strong>{title}</strong>
      {subtitle && <small>{subtitle}</small>}
    </button>
  );
}

function Skeleton({ rows = 5 }) {
  return <div className="skeleton-list">{Array.from({ length: rows }).map((_, i) => <div className="skeleton-row" key={i} />)}</div>;
}

function TrackList({ items, activeTrack, favorites, onPlay, onFavorite, onArtist, onAlbum, ranked = false }) {
  return (
    <div className="track-list">
      {items.map((track, index) => {
        const liked = !!favorites[track.id];
        const isActive = activeTrack?.id === track.id;
        return (
          <div className={isActive ? "track-row is-active" : "track-row"} key={`${track.id}-${index}`}>
            {ranked
              ? <span className="track-rank">{index + 1}</span>
              : <span className="track-index">{isActive ? <Volume2 size={14} /> : index + 1}</span>}
            <button className="track-art-button" onClick={() => onPlay(track, items)} aria-label={`Play ${track.title}`}>
              <Artwork color={track.color} image={track.image} />
              <span className="art-play"><Play size={14} fill="currentColor" /></span>
            </button>
            <div className="track-text">
              <button className="track-title" onClick={() => onPlay(track, items)}>{track.title}</button>
              <button className="link-btn small" disabled={!track.artistId} onClick={() => onArtist(track)}>{track.artist}</button>
            </div>
            <button className="track-album link-btn" disabled={!track.releaseGroupId} onClick={() => onAlbum(track)}>{track.album}</button>
            <button className={liked ? "icon-btn is-fav" : "icon-btn"} onClick={() => onFavorite(track)} aria-label="Toggle favorite">
              <Heart size={16} fill={liked ? "currentColor" : "none"} />
            </button>
            <span className="track-time">{track.duration}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState("Home");
  const [detail, setDetail] = useState(null); // { type: "artist" | "album", id, name?, title? }
  const [detailData, setDetailData] = useState(null);
  const [detailError, setDetailError] = useState("");
  const [discTab, setDiscTab] = useState("Albums");
  const [query, setQuery] = useState("");
  const [searchType, setSearchType] = useState("track");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [homeTracks, setHomeTracks] = useState([]);
  const [homeLoading, setHomeLoading] = useState(true);
  const [activeTrack, setActiveTrack] = useState(null);
  const [queueList, setQueueList] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [favorites, setFavorites] = useState({});
  const [dark, setDark] = useState(true);
  const [fullPlayer, setFullPlayer] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);

  const detailImage = detailData?.artist?.image || detailData?.album?.image || null;
  const themeImage = activeTrack?.image || detailImage || homeTracks[0]?.image || null;
  const themeVars = useCoverTheme(themeImage);

  useEffect(() => {
    const controller = new AbortController();
    getJSON("/api/home", controller.signal)
      .then(data => setHomeTracks(data.results || []))
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setHomeLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (page !== "Search" || q.length < 2) {
      setSearchResults([]); setSearchLoading(false); setSearchError("");
      return undefined;
    }
    const controller = new AbortController();
    setSearchLoading(true); setSearchResults([]); setSearchError("");
    const timer = setTimeout(() => {
      getJSON(`/api/search?q=${encodeURIComponent(q)}&type=${searchType}`, controller.signal)
        .then(data => setSearchResults(data.results || []))
        .catch(error => { if (error.name !== "AbortError") setSearchError("The catalog is unavailable right now. Try again in a moment."); })
        .finally(() => { if (!controller.signal.aborted) setSearchLoading(false); });
    }, 750);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [page, query, searchType]);

  useEffect(() => {
    if (!detail) { setDetailData(null); setDetailError(""); return undefined; }
    const controller = new AbortController();
    setDetailData(null); setDetailError(""); setDiscTab("Albums");
    const load = detail.type === "artist"
      ? Promise.all([
          getJSON(`/api/artist?id=${detail.id}`, controller.signal),
          getJSON(`/api/artist-albums?id=${detail.id}`, controller.signal)
        ]).then(([artist, albums]) => ({ artist, albums: albums.albums || [] }))
      : getJSON(`/api/album?id=${detail.id}`, controller.signal).then(album => ({ album }));
    load
      .then(setDetailData)
      .catch(error => { if (error.name !== "AbortError") setDetailError("This page couldn't load. Please try again."); });
    return () => controller.abort();
  }, [detail]);

  const groups = useMemo(() => groupReleases(detailData?.albums || []), [detailData]);
  const discTabs = DISCOGRAPHY_ORDER.filter(name => groups[name]?.length);
  const currentTab = discTabs.includes(discTab) ? discTab : discTabs[0];
  const libraryTracks = Object.values(favorites);

  function go(nextPage) {
    setPage(nextPage);
    setDetail(null);
    setFullPlayer(false);
    window.scrollTo({ top: 0 });
  }
  function openArtist(artist) {
    if (!artist?.id) return;
    setDetail({ type: "artist", id: artist.id, name: artist.name });
    setFullPlayer(false);
    window.scrollTo({ top: 0 });
  }
  function openAlbum(album) {
    if (!album?.id) return;
    setDetail({ type: "album", id: album.id, title: album.title });
    setFullPlayer(false);
    window.scrollTo({ top: 0 });
  }
  function startGenre(genre) {
    setPage("Search");
    setDetail(null);
    setSearchType("track");
    setQuery(genre.query);
  }

  // No audio provider yet: picking a song updates the player and the site colour.
  function playTrack(track, list = homeTracks) {
    setActiveTrack(track);
    setQueueList(list);
    setPlaying(true);
  }
  function stepTrack(direction) {
    const list = queueList.length ? queueList : homeTracks;
    if (!list.length) return;
    const index = Math.max(0, list.findIndex(t => t.id === activeTrack?.id));
    playTrack(list[(index + direction + list.length) % list.length], list);
  }
  function toggleFavorite(track) {
    setFavorites(current => {
      const next = { ...current };
      if (next[track.id]) delete next[track.id];
      else next[track.id] = track;
      return next;
    });
  }
  const trackArtist = track => openArtist({ id: track.artistId, name: track.artist });
  const trackAlbum = track => openAlbum({ id: track.releaseGroupId, title: track.album });
  const listProps = { activeTrack, favorites, onPlay: playTrack, onFavorite: toggleFavorite, onArtist: trackArtist, onAlbum: trackAlbum };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const heroTrack = homeTracks[0];
  const popular = homeTracks.slice(0, 5);

  const renderHome = () => (
    <>
      <header className="page-title">
        <h1>{greeting}</h1>
      </header>

      {heroTrack && (
        <section className="feature glass">
          <div className="feature-bg"><Artwork color={heroTrack.color} image={heroTrack.image} /></div>
          <div className="feature-body">
            <span className="eyebrow">Featured</span>
            <h2>{heroTrack.album}</h2>
            <p>{heroTrack.artist}</p>
            <div className="feature-actions">
              <button className="pill-btn primary" onClick={() => playTrack(heroTrack, homeTracks)}><Play size={15} fill="currentColor" /> Play</button>
              <button className="pill-btn" onClick={() => trackArtist(heroTrack)} disabled={!heroTrack.artistId}>View artist</button>
            </div>
          </div>
          <div className="feature-art"><Artwork color={heroTrack.color} image={heroTrack.image} /></div>
        </section>
      )}

      <Shelf title="Jump back in">
        {homeLoading && !homeTracks.length
          ? [0, 1, 2, 3, 4].map(i => <div className="media-card skeleton" key={i} />)
          : homeTracks.map(t => <MediaCard key={t.id} image={t.image} color={t.color} title={t.title} subtitle={t.artist} onClick={() => playTrack(t, homeTracks)} />)}
      </Shelf>

      <section className="split">
        <div className="glass panel">
          <header className="panel-head"><h2>Popular now</h2></header>
          {homeLoading && !homeTracks.length ? <Skeleton rows={5} /> : <TrackList items={popular} ranked {...listProps} />}
        </div>
        <div className="glass panel">
          <header className="panel-head"><h2>Browse genres</h2></header>
          <div className="genre-grid">
            {GENRES.map(genre => (
              <button key={genre.name} className={`genre-tile ${genre.color}`} onClick={() => startGenre(genre)}>
                <span>{genre.name}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <Shelf title="Made for you">
        {homeTracks.slice(4).map(t => <MediaCard key={t.id} image={t.image} color={t.color} title={t.album} subtitle={t.artist} onClick={() => openAlbum({ id: t.releaseGroupId, title: t.album })} />)}
      </Shelf>
    </>
  );

  const renderBrowse = () => (
    <>
      <header className="page-title">
        <h1>Browse</h1>
        <p>Choose a mood or search for anything.</p>
      </header>
      <div className="genre-grid large">
        {GENRES.map(genre => (
          <button key={genre.name} className={`genre-tile ${genre.color}`} onClick={() => startGenre(genre)}><span>{genre.name}</span></button>
        ))}
      </div>
      <Shelf title="Everything">
        {homeTracks.map(t => <MediaCard key={t.id} image={t.image} color={t.color} title={t.title} subtitle={t.artist} onClick={() => playTrack(t, homeTracks)} />)}
      </Shelf>
    </>
  );

  const renderSearch = () => (
    <>
      <header className="page-title">
        <h1>Search</h1>
      </header>
      <label className="search-bar glass">
        <Search size={18} />
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Songs, artists, albums" autoFocus />
        {query && <button className="icon-btn" onClick={() => setQuery("")} aria-label="Clear search"><X size={15} /></button>}
      </label>
      <div className="segmented">
        {[["track", "Songs"], ["artist", "Artists"], ["album", "Albums"]].map(([type, label]) => (
          <button key={type} className={searchType === type ? "is-active" : ""} onClick={() => setSearchType(type)}>{label}</button>
        ))}
      </div>

      {query.trim().length < 2 ? (
        <>
          <Shelf title="Browse all">
            {GENRES.map(genre => <button key={genre.name} className={`genre-tile tall ${genre.color}`} onClick={() => startGenre(genre)}><span>{genre.name}</span></button>)}
          </Shelf>
        </>
      ) : searchLoading ? <Skeleton />
        : searchError ? <div className="empty">{searchError}</div>
        : !searchResults.length ? <div className="empty">No results for “{query.trim()}”.</div>
        : searchType === "track" ? (
          <section className="glass panel wide">
            <TrackList items={searchResults} {...listProps} />
          </section>
        ) : searchType === "artist" ? (
          <div className="grid">
            {searchResults.map(artist => (
              <MediaCard key={artist.id} round label={initials(artist.name)} title={artist.name}
                subtitle={[artist.type, artist.country].filter(Boolean).join(" · ") || "Artist"} onClick={() => openArtist(artist)} />
            ))}
          </div>
        ) : (
          <div className="grid">
            {searchResults.map(album => (
              <MediaCard key={album.id} image={album.image} color="cover-night" title={album.title}
                subtitle={[album.artist, album.firstReleaseDate?.slice(0, 4)].filter(Boolean).join(" · ")} onClick={() => openAlbum(album)} />
            ))}
          </div>
        )}
    </>
  );

  const renderLibrary = () => (
    <>
      <header className="page-title">
        <h1>Library</h1>
        <p>{libraryTracks.length ? `${libraryTracks.length} liked songs` : "Songs you like show up here."}</p>
      </header>
      {libraryTracks.length
        ? <section className="glass panel wide"><TrackList items={libraryTracks} {...listProps} /></section>
        : <div className="empty-state glass"><Heart size={28} /><p>Tap the heart on any song to save it here.</p></div>}
    </>
  );

  const renderArtist = () => {
    if (detailError) return <div className="empty">{detailError}</div>;
    const artist = detailData?.artist;
    if (!artist) return <Skeleton rows={4} />;
    return (
      <>
        <section className="hero">
          <div className="hero-bg">{artist.image && <img src={artist.image} alt="" />}</div>
          <div className="hero-content">
            <div className="hero-avatar">{artist.image ? <img src={artist.image} alt="" /> : <span>{initials(artist.name)}</span>}</div>
            <div className="hero-text">
              <span className="eyebrow">Artist</span>
              <h1>{artist.name}</h1>
              <p className="meta">{[artist.type, artist.country, artist.begin && `since ${artist.begin.slice(0, 4)}`].filter(Boolean).join(" · ")}</p>
              {artist.disambiguation && <p className="meta dim">{artist.disambiguation}</p>}
            </div>
          </div>
          {!!artist.tags?.length && (
            <div className="tag-row">{artist.tags.map(tag => <span className="tag" key={tag}>{tag}</span>)}</div>
          )}
        </section>

        <section className="glass metadata-strip" aria-label="Artist information">
          <div><span>Origin</span><strong>{artist.area || artist.country || "Not listed"}</strong></div>
          <div><span>Career started</span><strong>{artist.begin || "Not listed"}</strong></div>
          <div><span>Artist type</span><strong>{artist.type || "Artist"}</strong></div>
          {artist.end && <div><span>Active until</span><strong>{artist.end}</strong></div>}
        </section>

        {artist.bio && (
          <section className="glass bio">
            <h2>About</h2>
            <p>{artist.bio}</p>
            {artist.wikipedia && <a href={artist.wikipedia} target="_blank" rel="noreferrer">Read more on Wikipedia ↗</a>}
          </section>
        )}

        {discTabs.length ? (
          <>
            <div className="segmented wrap">
              {discTabs.map(name => (
                <button key={name} className={currentTab === name ? "is-active" : ""} onClick={() => setDiscTab(name)}>
                  {name} <span className="count">{groups[name].length}</span>
                </button>
              ))}
            </div>
            <Shelf title={currentTab}>
              {groups[currentTab].map(release => (
                <MediaCard key={release.id} image={release.image} color="cover-night" title={release.title}
                  subtitle={release.firstReleaseDate ? release.firstReleaseDate.slice(0, 4) : "Unknown year"} onClick={() => openAlbum(release)} />
              ))}
            </Shelf>
          </>
        ) : <div className="empty">No releases listed for this artist yet.</div>}
      </>
    );
  };

  const renderAlbum = () => {
    if (detailError) return <div className="empty">{detailError}</div>;
    const album = detailData?.album;
    if (!album) return <Skeleton rows={4} />;
    return (
      <>
        <section className="hero album">
          <div className="hero-bg">{album.image && <img src={album.image} alt="" />}</div>
          <div className="hero-content">
            <div className="hero-cover"><Artwork color="cover-violet" image={album.image} /></div>
            <div className="hero-text">
              <span className="eyebrow">{(album.type || "Album")}</span>
              <h1>{album.title}</h1>
              <p className="meta">
                <button className="link-btn" disabled={!album.artistId} onClick={() => openArtist({ id: album.artistId, name: album.artist })}>{album.artist}</button>
                {" · "}{album.date ? album.date.slice(0, 4) : "Unknown year"}{album.tracks.length ? ` · ${album.tracks.length} songs` : ""}
              </p>
              <div className="feature-actions">
                <button className="pill-btn primary" disabled={!album.tracks.length} onClick={() => playTrack(album.tracks[0], album.tracks)}><Play size={15} fill="currentColor" /> Play</button>
              </div>
            </div>
          </div>
        </section>
        {(album.genres?.length || album.release) && (
          <section className="glass metadata-strip album-metadata" aria-label="Album information">
            <div><span>Release date</span><strong>{album.release?.date || album.date || "Not listed"}</strong></div>
            <div><span>Country</span><strong>{album.release?.country || "Not listed"}</strong></div>
            <div><span>Tracks</span><strong>{album.trackCount || 0}</strong></div>
            <div><span>Duration</span><strong>{album.totalDurationMs ? Math.floor(album.totalDurationMs / 60000) + " min" : "Not listed"}</strong></div>
            {!!album.release?.labels?.length && <div><span>Label</span><strong>{album.release.labels.join(", ")}</strong></div>}
            {!!album.genres?.length && <div className="metadata-genres"><span>Genres & styles</span><div className="tag-row">{album.genres.map(genre => <span className="tag" key={genre}>{genre}</span>)}</div></div>}
          </section>
        )}
        <section className="glass panel wide">
          {album.tracks.length
            ? <TrackList items={album.tracks} {...listProps} />
            : <div className="empty">Track listing isn't available for this release yet.</div>}
        </section>
      </>
    );
  };

  let body;
  if (detail?.type === "artist") body = renderArtist();
  else if (detail?.type === "album") body = renderAlbum();
  else if (page === "Browse") body = renderBrowse();
  else if (page === "Search") body = renderSearch();
  else if (page === "Library") body = renderLibrary();
  else body = renderHome();

  const navItems = [
    ["Home", "Home", Home],
    ["Browse", "Browse", Disc],
    ["Search", "Search", Search],
    ["Library", "Library", Library]
  ];
  const navActive = name => !detail && page === name;

  return (
    <div className={`app ${dark ? "theme-dark" : "theme-light"}`} style={themeVars}>
      <div className="aurora" aria-hidden="true" />

      <aside className="sidebar glass">
        <button className="brand" onClick={() => go("Home")}>
          <span className="brand-mark"><AudioLines size={18} /></span>
          <span>muse</span>
        </button>
        <nav className="nav">
          {navItems.map(([name, label, Icon]) => (
            <button key={name} className={navActive(name) ? "nav-item active" : "nav-item"} onClick={() => go(name)}>
              <Icon size={19} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <button className="nav-item" onClick={() => setDark(!dark)}>
            {dark ? <Sun size={19} /> : <Moon size={19} />}<span>{dark ? "Light" : "Dark"}</span>
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="toolbar glass">
          {detail
            ? <button className="back-btn" onClick={() => setDetail(null)}><ChevronLeft size={19} /> Back</button>
            : <span className="toolbar-title">{page}</span>}
          <div className="avatar-dot">M</div>
        </div>

        <div className="content">
          {body}
          <footer className="footer">
            <span>Made for listening</span>
            <span>Metadata: MusicBrainz · Audio provider pending</span>
          </footer>
        </div>
      </main>

      <nav className="tabbar glass">
        {navItems.map(([name, label, Icon]) => (
          <button key={name} className={navActive(name) ? "active" : ""} onClick={() => go(name)}>
            <Icon size={21} /><span>{label}</span>
          </button>
        ))}
      </nav>

      <footer className={`player glass${activeTrack ? "" : " idle"}`}>
        <div className="player-track">
          {activeTrack ? (
            <>
              <button className="player-art" onClick={() => setFullPlayer(true)} aria-label="Open now playing">
                <Artwork color={activeTrack.color} image={activeTrack.image} />
              </button>
              <div className="player-meta">
                <button className="player-title" onClick={() => setFullPlayer(true)}>{activeTrack.title}</button>
                <button className="link-btn small" disabled={!activeTrack.artistId} onClick={() => trackArtist(activeTrack)}>{activeTrack.artist}</button>
              </div>
              <button className={favorites[activeTrack.id] ? "icon-btn is-fav" : "icon-btn"} onClick={() => toggleFavorite(activeTrack)} aria-label="Favorite">
                <Heart size={17} fill={favorites[activeTrack.id] ? "currentColor" : "none"} />
              </button>
            </>
          ) : <span className="player-empty">Pick a song to start</span>}
        </div>
        <div className="player-center">
          <div className="controls">
            <button className="icon-btn" aria-label="Shuffle" disabled={!activeTrack}><Shuffle size={16} /></button>
            <button className="icon-btn" aria-label="Previous" onClick={() => stepTrack(-1)} disabled={!activeTrack}><SkipBack size={18} fill="currentColor" /></button>
            <button className="play-btn" aria-label={playing ? "Pause" : "Play"} onClick={() => activeTrack && setPlaying(!playing)} disabled={!activeTrack}>
              {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
            </button>
            <button className="icon-btn" aria-label="Next" onClick={() => stepTrack(1)} disabled={!activeTrack}><SkipForward size={18} fill="currentColor" /></button>
            <button className="icon-btn" aria-label="Repeat" disabled={!activeTrack}><Repeat size={16} /></button>
          </div>
          <div className="progress"><span /></div>
        </div>
        <div className="player-right">
          <button className="icon-btn" aria-label="Queue" onClick={() => setQueueOpen(!queueOpen)}><ListMusic size={17} /></button>
          <button className="icon-btn" aria-label="Volume"><Volume2 size={17} /></button>
          <button className="icon-btn" aria-label="Open player" onClick={() => activeTrack && setFullPlayer(true)} disabled={!activeTrack}><ChevronDown size={17} /></button>
        </div>
      </footer>

      {queueOpen && (
        <div className="queue glass">
          <div className="queue-head"><strong>Up next</strong><button className="icon-btn" onClick={() => setQueueOpen(false)} aria-label="Close queue"><X size={15} /></button></div>
          {(queueList.length ? queueList : homeTracks).slice(0, 6).map(t => (
            <button className="queue-item" key={t.id} onClick={() => { playTrack(t, queueList.length ? queueList : homeTracks); setQueueOpen(false); }}>
              <Artwork color={t.color} image={t.image} />
              <span><strong>{t.title}</strong><small>{t.artist}</small></span>
            </button>
          ))}
        </div>
      )}

      {fullPlayer && activeTrack && (
        <div className="now">
          <div className="now-bg"><Artwork color={activeTrack.color} image={activeTrack.image} /></div>
          <div className="now-inner">
            <button className="back-btn" onClick={() => setFullPlayer(false)}><ChevronDown size={20} /> Close</button>
            <div className="now-art"><Artwork color={activeTrack.color} image={activeTrack.image} /></div>
            <div className="now-info">
              <div>
                <h2>{activeTrack.title}</h2>
                <p><button className="link-btn" disabled={!activeTrack.artistId} onClick={() => { setFullPlayer(false); trackArtist(activeTrack); }}>{activeTrack.artist}</button></p>
                <p className="dim"><button className="link-btn" disabled={!activeTrack.releaseGroupId} onClick={() => { setFullPlayer(false); trackAlbum(activeTrack); }}>{activeTrack.album}</button></p>
              </div>
              <button className={favorites[activeTrack.id] ? "icon-btn big is-fav" : "icon-btn big"} onClick={() => toggleFavorite(activeTrack)} aria-label="Favorite">
                <Heart size={22} fill={favorites[activeTrack.id] ? "currentColor" : "none"} />
              </button>
            </div>
            <div className="progress wide"><span /></div>
            <div className="now-controls">
              <button className="icon-btn"><Shuffle size={18} /></button>
              <button className="icon-btn big" onClick={() => stepTrack(-1)}><SkipBack size={24} fill="currentColor" /></button>
              <button className="play-btn xl" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"}>
                {playing ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}
              </button>
              <button className="icon-btn big" onClick={() => stepTrack(1)}><SkipForward size={24} fill="currentColor" /></button>
              <button className="icon-btn"><Repeat size={18} /></button>
            </div>
            <p className="now-note">Audio provider not connected yet, so playback is preview only.</p>
          </div>
        </div>
      )}
    </div>
  );
}
