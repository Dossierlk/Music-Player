import { useEffect, useMemo, useState } from "react";
import {
  AudioLines, Search, Home, Compass, Library, Heart, Play, Pause,
  SkipBack, SkipForward, Shuffle, Repeat, Volume2, MoreHorizontal,
  ChevronDown, ChevronLeft, ListMusic, Sun, Moon, X, Clock3
} from "lucide-react";

const FALLBACK_RGB = [141, 121, 221];
const DISCOGRAPHY_ORDER = ["Albums", "EPs", "Singles", "Compilations", "Live", "Other"];

// Small client-side memo so going back and forth between pages never refetches.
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

// Averages the colourful pixels of a cover (tiny canvas sample). Returns null if the image
// can't be read (for example when the host blocks cross-origin pixels), so the default is kept.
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
          if (max - min < 30 || max < 40) continue; // skip greys and near-black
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

// CSS variables that retint the whole app to the current cover colour.
function useCoverTheme(image) {
  const [rgb, setRgb] = useState(null);
  useEffect(() => {
    let active = true;
    if (!image) { setRgb(null); return undefined; }
    sampleCover(image).then(color => { if (active) setRgb(color); });
    return () => { active = false; };
  }, [image]);
  const base = rgb || FALLBACK_RGB;
  return {
    "--accent": `rgb(${lighten(base, 0.3).join(",")})`,
    "--accent-soft": `rgba(${base.join(",")},.2)`,
    "--glow": `rgba(${base.join(",")},.55)`,
    "--glow-deep": `rgba(${base.join(",")},.22)`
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

function initials(name = "") {
  return name.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "♪";
}

function Artwork({ color, image, className = "", label }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const showImage = image && image !== failedUrl;
  return (
    <div className={`artwork ${color || "cover-night"} ${className}`}>
      {showImage
        ? <img src={image} alt="" loading="lazy" decoding="async" onError={() => setFailedUrl(image)} />
        : <><span className="artwork-glow" /><span className="artwork-mark">{label || "♪"}</span></>}
    </div>
  );
}

function Skeleton({ rows = 6 }) {
  return <div className="skeleton-list">{Array.from({ length: rows }).map((_, i) => <div className="skeleton-row" key={i} />)}</div>;
}

function TrackList({ items, activeTrack, favorites, onPlay, onFavorite, onArtist, onAlbum }) {
  return (
    <div className="track-list glass">
      {items.map((track, index) => {
        const liked = !!favorites[track.id];
        const isActive = activeTrack?.id === track.id;
        return (
          <div className={isActive ? "track-row is-active" : "track-row"} key={track.id}>
            <span className="track-index">{isActive ? <Volume2 size={13} /> : String(index + 1).padStart(2, "0")}</span>
            <button className="track-art-button" onClick={() => onPlay(track, items)} aria-label={`Play ${track.title}`}>
              <Artwork color={track.color} image={track.image} />
              <span className="art-play"><Play size={14} fill="currentColor" /></span>
            </button>
            <div className="track-text">
              <button className="track-title" onClick={() => onPlay(track, items)}>{track.title}</button>
              <button className="link small" disabled={!track.artistId} onClick={() => onArtist(track)}>{track.artist}</button>
            </div>
            <button className="track-album link" disabled={!track.releaseGroupId} onClick={() => onAlbum(track)}>{track.album}</button>
            <button className={liked ? "icon-btn is-fav" : "icon-btn"} onClick={() => onFavorite(track)} aria-label="Toggle favorite">
              <Heart size={16} fill={liked ? "currentColor" : "none"} />
            </button>
            <span className="track-time"><Clock3 size={12} />{track.duration}</span>
          </div>
        );
      })}
    </div>
  );
}

function TrackCard({ track, onPlay }) {
  return (
    <button className="card track-card" onClick={() => onPlay(track)}>
      <div className="track-card-art"><Artwork color={track.color} image={track.image} /><span className="art-play round"><Play size={18} fill="currentColor" /></span></div>
      <strong>{track.title}</strong>
      <small>{track.artist}</small>
    </button>
  );
}

export default function App() {
  const [page, setPage] = useState("Listen Now");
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
  const [favorites, setFavorites] = useState({}); // id -> track
  const [dark, setDark] = useState(true);
  const [fullPlayer, setFullPlayer] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);

  const detailImage = detailData?.artist?.image || detailData?.album?.image || null;
  const themeImage = activeTrack?.image || detailImage || homeTracks[0]?.image || null;
  const themeVars = useCoverTheme(themeImage);

  // Starting catalog: one cached request to /api/home.
  useEffect(() => {
    const controller = new AbortController();
    getJSON("/api/home", controller.signal)
      .then(data => setHomeTracks(data.results || []))
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setHomeLoading(false); });
    return () => controller.abort();
  }, []);

  // Debounced search.
  useEffect(() => {
    const q = query.trim();
    if (page !== "Search" || q.length < 2) {
      setSearchResults([]); setSearchLoading(false); setSearchError("");
      return undefined;
    }
    const controller = new AbortController();
    setSearchLoading(true); setSearchError("");
    const timer = setTimeout(() => {
      getJSON(`/api/search?q=${encodeURIComponent(q)}&type=${searchType}`, controller.signal)
        .then(data => setSearchResults(data.results || []))
        .catch(error => { if (error.name !== "AbortError") setSearchError("The catalog is unavailable right now. Try again in a moment."); })
        .finally(() => { if (!controller.signal.aborted) setSearchLoading(false); });
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [page, query, searchType]);

  // Artist or album page data.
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
  const isSearching = page === "Search" && query.trim().length >= 2;

  function go(nextPage) {
    setPage(nextPage);
    setDetail(null);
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

  // Audio provider not connected yet: selecting a song updates the player and the colour theme.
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

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const heroTrack = homeTracks[0];

  const renderHome = () => (
    <>
      <section className="page-head">
        <span className="kicker">A MOMENT FOR YOU</span>
        <h1>{greeting}.</h1>
      </section>

      {heroTrack && (
        <section className="hero glass">
          <div className="hero-bg"><Artwork color={heroTrack.color} image={heroTrack.image} /></div>
          <div className="hero-body">
            <div className="hero-cover"><Artwork color={heroTrack.color} image={heroTrack.image} /></div>
            <div className="hero-copy">
              <span className="kicker">START HERE</span>
              <h2>{heroTrack.title}</h2>
              <p><button className="link" onClick={() => trackArtist(heroTrack)} disabled={!heroTrack.artistId}>{heroTrack.artist}</button> · {heroTrack.album}</p>
              <div className="hero-actions">
                <button className="btn-primary" onClick={() => playTrack(heroTrack, homeTracks)}><Play size={15} fill="currentColor" /> Play</button>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head"><div><span className="kicker">PICKED FOR YOU</span><h2>Made for you</h2></div></div>
        {homeLoading && !homeTracks.length ? <div className="card-grid">{[0,1,2,3].map(i => <div className="card skeleton-card" key={i} />)}</div>
          : <div className="card-grid">{homeTracks.slice(0, 4).map(t => <TrackCard key={t.id} track={t} onPlay={t => playTrack(t, homeTracks)} />)}</div>}
      </section>

      <section className="section">
        <div className="section-head"><div><span className="kicker">CURATED STARTING POINTS</span><h2>Start listening</h2></div></div>
        {homeLoading && !homeTracks.length ? <Skeleton /> : homeTracks.length
          ? <TrackList items={homeTracks} activeTrack={activeTrack} favorites={favorites} onPlay={playTrack} onFavorite={toggleFavorite} onArtist={trackArtist} onAlbum={trackAlbum} />
          : <div className="empty">The catalog is unavailable right now.</div>}
      </section>
    </>
  );

  const renderBrowse = () => (
    <>
      <section className="page-head">
        <span className="kicker">EXPLORE</span>
        <h1>Find your next favorite.</h1>
        <p>Pick a song to start, or search for any artist or album.</p>
      </section>
      <section className="section">
        {homeLoading && !homeTracks.length ? <div className="card-grid">{[0,1,2,3,4,5].map(i => <div className="card skeleton-card" key={i} />)}</div>
          : <div className="card-grid">{homeTracks.map(t => <TrackCard key={t.id} track={t} onPlay={t => playTrack(t, homeTracks)} />)}</div>}
      </section>
    </>
  );

  const renderSearch = () => (
    <>
      <section className="page-head">
        <span className="kicker">FIND YOUR SOUND</span>
        <h1>Search</h1>
        <label className="search-field glass">
          <Search size={18} />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Songs, artists, albums" autoFocus />
          {query && <button className="icon-btn" onClick={() => setQuery("")} aria-label="Clear search"><X size={15} /></button>}
        </label>
        <div className="chip-tabs">
          {[["track", "Songs"], ["artist", "Artists"], ["album", "Albums"]].map(([type, label]) => (
            <button key={type} className={searchType === type ? "chip is-active" : "chip"} onClick={() => setSearchType(type)}>{label}</button>
          ))}
        </div>
      </section>

      {query.trim().length < 2 ? <div className="empty">Type at least two characters to search worldwide music metadata.</div>
        : searchLoading ? <Skeleton />
        : searchError ? <div className="empty">{searchError}</div>
        : !searchResults.length ? <div className="empty">No results for “{query.trim()}”.</div>
        : searchType === "track" ? <TrackList items={searchResults} activeTrack={activeTrack} favorites={favorites} onPlay={playTrack} onFavorite={toggleFavorite} onArtist={trackArtist} onAlbum={trackAlbum} />
        : searchType === "artist" ? (
          <div className="card-grid">
            {searchResults.map(artist => (
              <button className="card artist-card" key={artist.id} onClick={() => openArtist(artist)}>
                <span className="avatar">{initials(artist.name)}</span>
                <strong>{artist.name}</strong>
                <small>{[artist.type, artist.country, artist.disambiguation].filter(Boolean).join(" · ") || "Artist"}</small>
              </button>
            ))}
          </div>
        ) : (
          <div className="card-grid">
            {searchResults.map(album => (
              <button className="card release-card" key={album.id} onClick={() => openAlbum(album)}>
                <Artwork color="cover-night" image={album.image} />
                <strong>{album.title}</strong>
                <small>{[album.artist, album.firstReleaseDate].filter(Boolean).join(" · ")}</small>
              </button>
            ))}
          </div>
        )}
    </>
  );

  const renderLibrary = () => (
    <>
      <section className="page-head">
        <span className="kicker">YOUR COLLECTION</span>
        <h1>Library</h1>
        <p>{libraryTracks.length ? `${libraryTracks.length} saved songs` : "Songs you favorite show up here."}</p>
      </section>
      {libraryTracks.length
        ? <TrackList items={libraryTracks} activeTrack={activeTrack} favorites={favorites} onPlay={playTrack} onFavorite={toggleFavorite} onArtist={trackArtist} onAlbum={trackAlbum} />
        : <div className="empty">Tap the heart on any song to save it.</div>}
    </>
  );

  const renderArtist = () => {
    if (detailError) return <div className="empty">{detailError}</div>;
    const artist = detailData?.artist;
    if (!artist) return <ArtistSkeleton />;
    return (
      <>
        <section className="hero glass hero-detail">
          <div className="hero-bg">{artist.image && <img src={artist.image} alt="" />}</div>
          <div className="hero-body">
            <div className="hero-avatar">{artist.image ? <img src={artist.image} alt="" /> : <span>{initials(artist.name)}</span>}</div>
            <div className="hero-copy">
              <span className="kicker">ARTIST</span>
              <h1>{artist.name}</h1>
              <p className="meta">{[artist.type, artist.country, artist.begin && `since ${artist.begin.slice(0, 4)}`].filter(Boolean).join(" · ")}</p>
              {artist.disambiguation && <p className="meta dim">{artist.disambiguation}</p>}
              {!!artist.tags?.length && <div className="chips">{artist.tags.map(tag => <span className="chip" key={tag}>{tag}</span>)}</div>}
            </div>
          </div>
        </section>

        {artist.bio && (
          <section className="glass bio">
            <p>{artist.bio}</p>
            {artist.wikipedia && <a href={artist.wikipedia} target="_blank" rel="noreferrer">Read more on Wikipedia ↗</a>}
          </section>
        )}

        <section className="section">
          <div className="section-head">
            <div><span className="kicker">DISCOGRAPHY</span><h2>Releases</h2></div>
            <span className="count">{detailData.albums.length} total</span>
          </div>
          {discTabs.length ? (
            <>
              <div className="chip-tabs">
                {discTabs.map(name => (
                  <button key={name} className={currentTab === name ? "chip is-active" : "chip"} onClick={() => setDiscTab(name)}>
                    {name} <span className="chip-count">{groups[name].length}</span>
                  </button>
                ))}
              </div>
              <div className="card-grid">
                {groups[currentTab].map(release => (
                  <button className="card release-card" key={release.id} onClick={() => openAlbum(release)}>
                    <Artwork color="cover-night" image={release.image} />
                    <strong>{release.title}</strong>
                    <small>{release.firstReleaseDate || "Unknown date"}</small>
                  </button>
                ))}
              </div>
            </>
          ) : <div className="empty">No releases listed for this artist yet.</div>}
        </section>
      </>
    );
  };

  const renderAlbum = () => {
    if (detailError) return <div className="empty">{detailError}</div>;
    const album = detailData?.album;
    if (!album) return <ArtistSkeleton />;
    return (
      <>
        <section className="hero glass hero-detail">
          <div className="hero-bg">{album.image && <img src={album.image} alt="" />}</div>
          <div className="hero-body">
            <div className="hero-cover large"><Artwork color="cover-violet" image={album.image} /></div>
            <div className="hero-copy">
              <span className="kicker">{(album.type || "Album").toUpperCase()}</span>
              <h1>{album.title}</h1>
              <p className="meta">
                <button className="link" disabled={!album.artistId} onClick={() => openArtist({ id: album.artistId, name: album.artist })}>{album.artist}</button>
                {" · "}{album.date || "Unknown date"}{album.tracks.length ? ` · ${album.tracks.length} songs` : ""}
              </p>
              <div className="hero-actions">
                <button className="btn-primary" disabled={!album.tracks.length} onClick={() => playTrack(album.tracks[0], album.tracks)}><Play size={15} fill="currentColor" /> Play</button>
              </div>
            </div>
          </div>
        </section>
        <section className="section">
          <div className="section-head"><div><span className="kicker">TRACKLIST</span><h2>Songs</h2></div></div>
          {album.tracks.length
            ? <TrackList items={album.tracks} activeTrack={activeTrack} favorites={favorites} onPlay={playTrack} onFavorite={toggleFavorite} onArtist={trackArtist} onAlbum={trackAlbum} />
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

  const navButton = (name, label, Icon) => (
    <button className={!detail && page === name ? "nav-link selected" : "nav-link"} onClick={() => go(name)}>
      <Icon size={18} /> {label}
    </button>
  );

  return (
    <div className={`music-app ${dark ? "theme-dark" : "theme-light"}${activeTrack ? " has-player" : ""}`} style={themeVars}>
      <div className="aurora" aria-hidden="true" />

      <aside className="sidebar glass">
        <button className="brand" onClick={() => { go("Listen Now"); setQuery(""); }}>
          <span className="brand-symbol"><AudioLines size={19} /></span>
          <span>muse<span className="brand-period">.</span></span>
        </button>
        <div className="sidebar-label">DISCOVER</div>
        <nav className="side-nav">
          {navButton("Listen Now", "Listen Now", Home)}
          {navButton("Browse", "Browse", Compass)}
          {navButton("Search", "Search", Search)}
        </nav>
        <div className="sidebar-label">YOUR LIBRARY</div>
        <nav className="side-nav">
          {navButton("Library", "Songs", Library)}
          <button className="nav-link" onClick={() => go("Library")}><Heart size={18} /> Favorites</button>
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-link" onClick={() => setDark(!dark)}>
            {dark ? <Sun size={17} /> : <Moon size={17} />} {dark ? "Light appearance" : "Dark appearance"}
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar glass">
          {detail
            ? <button className="back-btn" onClick={() => setDetail(null)}><ChevronLeft size={18} /> Back</button>
            : <span className="topbar-caption">A PERSONAL SPACE FOR MUSIC</span>}
          <div className="topbar-actions">
            <button className="icon-btn" onClick={() => setDark(!dark)} aria-label="Toggle appearance">{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
            <div className="profile-avatar">M</div>
          </div>
        </header>
        <div className="content-wrap">
          {body}
          <footer className="page-footer">
            <span>Made for listening.</span>
            <span>METADATA: MUSICBRAINZ · AUDIO PROVIDER PENDING</span>
          </footer>
        </div>
      </main>

      <nav className="mobile-nav glass">
        {[["Listen Now", "Listen", Home], ["Browse", "Browse", Compass], ["Search", "Search", Search], ["Library", "Library", Library]].map(([name, label, Icon]) => (
          <button key={name} className={!detail && page === name ? "is-active" : ""} onClick={() => go(name)}><Icon size={19} /><span>{label}</span></button>
        ))}
      </nav>

      <footer className={`dock glass${activeTrack ? "" : " is-idle"}`}>
        <div className="dock-track">
          {activeTrack ? (
            <>
              <button className="dock-art" onClick={() => setFullPlayer(true)} aria-label="Open now playing"><Artwork color={activeTrack.color} image={activeTrack.image} /></button>
              <div className="dock-meta">
                <button className="dock-title" onClick={() => setFullPlayer(true)}>{activeTrack.title}</button>
                <button className="link small" disabled={!activeTrack.artistId} onClick={() => trackArtist(activeTrack)}>{activeTrack.artist}</button>
              </div>
              <button className={favorites[activeTrack.id] ? "icon-btn is-fav" : "icon-btn"} onClick={() => toggleFavorite(activeTrack)} aria-label="Favorite">
                <Heart size={16} fill={favorites[activeTrack.id] ? "currentColor" : "none"} />
              </button>
            </>
          ) : <span className="dock-empty">Pick a song to start</span>}
        </div>
        <div className="dock-center">
          <div className="dock-controls">
            <button className="icon-btn" aria-label="Previous" onClick={() => stepTrack(-1)} disabled={!activeTrack}><SkipBack size={17} fill="currentColor" /></button>
            <button className="play-btn" aria-label={playing ? "Pause" : "Play"} onClick={() => activeTrack && setPlaying(!playing)} disabled={!activeTrack}>
              {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
            </button>
            <button className="icon-btn" aria-label="Next" onClick={() => stepTrack(1)} disabled={!activeTrack}><SkipForward size={17} fill="currentColor" /></button>
          </div>
          <div className="dock-progress"><span /></div>
        </div>
        <div className="dock-right">
          <button className="icon-btn" aria-label="Queue" onClick={() => setQueueOpen(!queueOpen)}><ListMusic size={17} /></button>
          <button className="icon-btn" aria-label="Volume"><Volume2 size={17} /></button>
          <button className="icon-btn" aria-label="Open player" onClick={() => activeTrack && setFullPlayer(true)} disabled={!activeTrack}><ChevronDown size={17} /></button>
        </div>
      </footer>

      {queueOpen && (
        <div className="queue-popover glass">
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
        <div className="full-player">
          <div className="full-bg"><Artwork color={activeTrack.color} image={activeTrack.image} /></div>
          <div className="full-inner">
            <button className="back-btn" onClick={() => setFullPlayer(false)}><ChevronDown size={20} /> Close</button>
            <div className="full-art"><Artwork color={activeTrack.color} image={activeTrack.image} /></div>
            <div className="full-info">
              <div>
                <h2>{activeTrack.title}</h2>
                <p><button className="link" disabled={!activeTrack.artistId} onClick={() => { setFullPlayer(false); trackArtist(activeTrack); }}>{activeTrack.artist}</button></p>
                <p className="dim"><button className="link" disabled={!activeTrack.releaseGroupId} onClick={() => { setFullPlayer(false); trackAlbum(activeTrack); }}>{activeTrack.album}</button></p>
              </div>
              <button className={favorites[activeTrack.id] ? "icon-btn big is-fav" : "icon-btn big"} onClick={() => toggleFavorite(activeTrack)} aria-label="Favorite">
                <Heart size={22} fill={favorites[activeTrack.id] ? "currentColor" : "none"} />
              </button>
            </div>
            <div className="dock-progress wide"><span /></div>
            <div className="full-controls">
              <button className="icon-btn"><Shuffle size={18} /></button>
              <button className="icon-btn big" onClick={() => stepTrack(-1)}><SkipBack size={24} fill="currentColor" /></button>
              <button className="play-btn xl" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"}>
                {playing ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}
              </button>
              <button className="icon-btn big" onClick={() => stepTrack(1)}><SkipForward size={24} fill="currentColor" /></button>
              <button className="icon-btn"><Repeat size={18} /></button>
            </div>
            <p className="full-note">Audio provider connect වෙනකම් playback වෙන්නේ නැහැ.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function ArtistSkeleton() {
  return (
    <>
      <div className="hero glass hero-detail skeleton-hero" />
      <Skeleton rows={5} />
    </>
  );
}
