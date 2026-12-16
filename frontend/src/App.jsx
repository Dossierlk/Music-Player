import { useEffect, useMemo, useState } from "react";
import {
  AudioLines, Search, Home, Compass, Library, Heart, Play, Pause,
  SkipBack, SkipForward, Shuffle, Repeat, Volume2, MoreHorizontal,
  ChevronDown, ListMusic, Plus, Sun, Moon, X, Music2, Clock3
} from "lucide-react";

const tracks = [
  { id: 1, title: "After Hours", artist: "The Weeknd", album: "After Hours", duration: "6:01", color: "cover-red", tag: "Essentials" },
  { id: 2, title: "Nights", artist: "Frank Ocean", album: "Blonde", duration: "5:07", color: "cover-sand", tag: "Chill" },
  { id: 3, title: "The Color Violet", artist: "Tory Lanez", album: "Alone at Prom", duration: "3:46", color: "cover-violet", tag: "Late night" },
  { id: 4, title: "505", artist: "Arctic Monkeys", album: "Favourite Worst Nightmare", duration: "4:13", color: "cover-blue", tag: "Alternative" },
  { id: 5, title: "No Idea", artist: "Don Toliver", album: "Heaven or Hell", duration: "2:33", color: "cover-orange", tag: "R&B" },
  { id: 6, title: "Call Out My Name", artist: "The Weeknd", album: "My Dear Melancholy,", duration: "3:48", color: "cover-night", tag: "Essentials" },
  { id: 7, title: "After Dark", artist: "Mr.Kitty", album: "Time", duration: "4:17", color: "cover-pink", tag: "Electronic" },
  { id: 8, title: "90210", artist: "Travis Scott", album: "Rodeo", duration: "5:39", color: "cover-earth", tag: "Hip-Hop" }
];

const mixes = [
  { title: "Midnight moods", subtitle: "A little after dark.", color: "mix-midnight", icon: "✦" },
  { title: "The slow down", subtitle: "Take your time.", color: "mix-slow", icon: "◒" },
  { title: "New perspective", subtitle: "Find something new.", color: "mix-new", icon: "✳" },
  { title: "Deep focus", subtitle: "Stay in your own world.", color: "mix-focus", icon: "◉" }
];

function Artwork({ color, image, className = "" }) {
  return <div className={`artwork ${color || "cover-night"} ${className}`}>{image ? <img src={image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = "none"; }}/> : <><span className="artwork-glow" /><span className="artwork-mark">M</span></>}</div>;
}

export default function App() {
  const [page, setPage] = useState("Listen Now");
  const [query, setQuery] = useState("");
  const [activeTrack, setActiveTrack] = useState(tracks[0]);
  const [playing, setPlaying] = useState(false);
  const [favorites, setFavorites] = useState([2, 6]);
  const [dark, setDark] = useState(false);
  const [fullPlayer, setFullPlayer] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [catalogTracks, setCatalogTracks] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchType, setSearchType] = useState("track");
  const [catalogResults, setCatalogResults] = useState([]);
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [artistDetails, setArtistDetails] = useState(null);
  const [artistAlbums, setArtistAlbums] = useState([]);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [albumDetails, setAlbumDetails] = useState(null);

  useEffect(() => {
    if (page !== "Search" || query.trim().length < 2 || selectedArtist || selectedAlbum) {
      setCatalogTracks([]);
      setCatalogResults([]);
      setSearchLoading(false);
      setSearchError("");
      return;
    }
    const controller = new AbortController();
    setCatalogTracks([]);
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      setSearchError("");
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}&type=${searchType}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Music catalog is temporarily unavailable.");
        const data = await response.json();
        setCatalogResults(data.results || []);
        setCatalogTracks(data.results || []);
      } catch (error) {
        if (error.name !== "AbortError") setSearchError(error.message || "Could not search the music catalog.");
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 550);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [page, query, searchType, selectedArtist, selectedAlbum]);


  useEffect(() => {
    if (!selectedArtist) return;
    const controller = new AbortController();
    setArtistDetails(null); setArtistAlbums([]);
    Promise.all([
      fetch("/api/artist?id=" + selectedArtist.id, { signal: controller.signal }).then(r => r.json()),
      fetch("/api/artist-albums?id=" + selectedArtist.id, { signal: controller.signal }).then(r => r.json())
    ]).then(([artist, albums]) => { setArtistDetails(artist); setArtistAlbums(albums.albums || []); }).catch(() => {});
    return () => controller.abort();
  }, [selectedArtist]);

  useEffect(() => {
    if (!selectedAlbum) return;
    const controller = new AbortController();
    setAlbumDetails(null);
    fetch("/api/album?id=" + selectedAlbum.id, { signal: controller.signal }).then(r => r.json()).then(setAlbumDetails).catch(() => {});
    return () => controller.abort();
  }, [selectedAlbum]);

  const visibleTracks = useMemo(() => {
    const source = page === "Library" ? tracks.filter(t => favorites.includes(t.id)) : page === "Search" && searchType === "track" && query.trim().length >= 2 ? catalogTracks : tracks;
    if (!query.trim()) return source;
    const q = query.toLowerCase();
    return source.filter(t => [t.title, t.artist, t.album].join(" ").toLowerCase().includes(q));
  }, [page, query, favorites, catalogTracks, searchType]);

  function openArtist(artist) { setSelectedArtist(artist); setSelectedAlbum(null); setArtistDetails(null); }
  function openAlbum(album) { setSelectedAlbum(album); setSelectedArtist(null); setAlbumDetails(null); }
  function playTrack(track) {
    setActiveTrack(track);
    setPlaying(true);
  }
  function nextTrack(direction = 1) {
    const index = tracks.findIndex(t => t.id === activeTrack.id);
    playTrack(tracks[(index + direction + tracks.length) % tracks.length]);
  }
  function toggleFavorite(id) {
    setFavorites(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id]);
  }

  return (
    <div className={`music-app ${dark ? "theme-dark" : "theme-light"}`}>
      <aside className="sidebar">
        <button className="brand" onClick={() => { setPage("Listen Now"); setQuery(""); }}><span className="brand-symbol"><AudioLines size={20}/></span><span>muse<span className="brand-period">.</span></span></button>
        <div className="sidebar-label">DISCOVER</div>
        <nav className="side-nav">
          <button className={page === "Listen Now" ? "nav-link selected" : "nav-link"} onClick={() => setPage("Listen Now")}><Home size={18}/> Listen Now</button>
          <button className={page === "Browse" ? "nav-link selected" : "nav-link"} onClick={() => setPage("Browse")}><Compass size={18}/> Browse</button>
          <button className={page === "Search" ? "nav-link selected" : "nav-link"} onClick={() => setPage("Search")}><Search size={18}/> Search</button>
        </nav>
        <div className="sidebar-label library-label">YOUR LIBRARY</div>
        <nav className="side-nav">
          <button className={page === "Library" ? "nav-link selected" : "nav-link"} onClick={() => setPage("Library")}><Library size={18}/> Songs</button>
          <button className="nav-link" onClick={() => setPage("Library")}><Heart size={18}/> Favorites</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-promo"><span className="promo-icon"><AudioLines size={17}/></span><strong>Your sound.<br/>Your space.</strong><small>A quieter way to listen.</small></div>
          <button className="theme-toggle" onClick={() => setDark(!dark)}>{dark ? <Sun size={17}/> : <Moon size={17}/>} {dark ? "Light appearance" : "Dark appearance"}</button>
          <span className="sidebar-version">MUSE · PREVIEW</span>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-caption">A PERSONAL SPACE FOR MUSIC</div>
          <div className="topbar-actions">
            <button className="top-icon" onClick={() => setDark(!dark)} aria-label="Toggle appearance">{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>
            <div className="profile-avatar">M</div>
          </div>
        </header>

        <div className="content-wrap">
          {(page === "Listen Now" || page === "Browse") && (
            <>
              <section className="welcome-row">
                <div><div className="overline">A MOMENT FOR YOU</div><h1>{page === "Browse" ? "Find your next favorite." : "Good evening."}</h1><p>A little space for the music that feels like you.</p></div>
                <div className="welcome-orb"><span/><i/><b/></div>
              </section>
              <section className="featured-section">
                <div className="featured-copy"><span className="feature-kicker">MADE FOR YOUR MOMENT</span><h2>Let the night<br/><em>unfold.</em></h2><p>A collection for wherever your mind wanders.</p><button className="feature-button" onClick={() => playTrack(tracks[0])}><Play size={15} fill="currentColor"/> Play mix</button></div>
                <div className="feature-art"><div className="feature-disc"><span/></div><div className="feature-spark spark-one">✳</div><div className="feature-spark spark-two">✦</div></div>
              </section>
              <section className="section-block">
                <div className="section-title-row"><div><div className="overline">PICKED FOR YOU</div><h2>Made for you</h2></div><button className="text-link" onClick={() => setPage("Browse")}>See all <span>↗</span></button></div>
                <div className="mix-grid">{mixes.map((mix, i) => <button className="mix-card" key={mix.title} onClick={() => playTrack(tracks[i])}><div className={`mix-art ${mix.color}`}><span>{mix.icon}</span></div><strong>{mix.title}</strong><small>{mix.subtitle}</small></button>)}</div>
              </section>
            </>
          )}

          {(page === "Search" || page === "Library") && (
            <section className="page-heading">
              <div className="overline">{page === "Search" ? "FIND YOUR SOUND" : "YOUR COLLECTION"}</div>
              <h1>{page === "Search" ? (selectedArtist ? selectedArtist.name : selectedAlbum ? selectedAlbum.title : "Search.") : "Your library."}</h1>
              <p>{page === "Search" ? (selectedArtist ? "Artist profile and discography." : selectedAlbum ? "Album details and artwork." : "Songs, artists, albums. Start anywhere.") : "The music you keep close."}</p>
              {!selectedArtist && !selectedAlbum && <div className="search-field"><Search size={19}/><input value={query} onChange={e => setQuery(e.target.value)} onFocus={() => setPage("Search")} placeholder="What do you want to hear?" autoFocus={page === "Search"}/>{query && <button onClick={() => setQuery("")}><X size={16}/></button>}</div>}
            </section>
          )}

          {page === "Listen Now" && <section className="section-block recent-block"><div className="section-title-row"><div><div className="overline">BACK IN YOUR ROTATION</div><h2>Recently played</h2></div><button className="text-link" onClick={() => setPage("Library")}>View library <span>↗</span></button></div><TrackList items={tracks.slice(0, 5)} activeTrack={activeTrack} playing={playing} favorites={favorites} onPlay={playTrack} onFavorite={toggleFavorite}/></section>}

          {page === "Search" && !selectedArtist && !selectedAlbum && <div className="catalog-tabs">{[["track","Songs"],["artist","Artists"],["album","Albums"]].map(([type,label]) => <button key={type} className={searchType === type ? "catalog-tab active" : "catalog-tab"} onClick={() => setSearchType(type)}>{label}</button>)}</div>}
          {page === "Search" && selectedArtist && <section className="section-block profile-section"><button className="back-link" onClick={() => setSelectedArtist(null)}>← Back to search</button>{!artistDetails ? <div className="no-results">Loading artist…</div> : <><div className="artist-hero"><div className="artist-avatar">{artistDetails.image ? <img src={artistDetails.image} alt="" loading="lazy"/> : artistDetails.name?.slice(0,1)}</div><div><div className="overline">ARTIST</div><h2>{artistDetails.name}</h2><p>{[artistDetails.type,artistDetails.country,artistDetails.begin].filter(Boolean).join(" · ")}</p>{artistDetails.disambiguation && <small>{artistDetails.disambiguation}</small>}</div></div><div className="section-title-row"><h2>Albums</h2><span className="subtle-count">{artistAlbums.length} RELEASES</span></div><div className="album-grid">{artistAlbums.map(album => <button className="catalog-card" key={album.id} onClick={() => openAlbum(album)}><Artwork color={album.color} image={album.image}/><strong>{album.title}</strong><small>{album.date || "Release date unknown"}</small></button>)}</div>{artistDetails.wikipedia && <a className="wiki-link" href={artistDetails.wikipedia} target="_blank" rel="noreferrer">Read more about this artist ↗</a>}</>}</section>}
          {page === "Search" && selectedAlbum && <section className="section-block profile-section"><button className="back-link" onClick={() => setSelectedAlbum(null)}>← Back to search</button>{!albumDetails ? <div className="no-results">Loading album…</div> : <div className="album-detail"><Artwork color="cover-violet" image={albumDetails.image}/><div><div className="overline">ALBUM</div><h2>{albumDetails.title}</h2><p>{albumDetails.artist}</p><small>{albumDetails.date || "Release date unknown"} · {albumDetails.type}</small></div></div>}</section>}
          {page === "Search" && !selectedArtist && !selectedAlbum && <section className="section-block results-block"><div className="section-title-row"><div><div className="overline">THE CATALOG</div><h2>{searchType === "track" ? "Songs" : searchType === "artist" ? "Artists" : "Albums"}</h2></div><span className="subtle-count">{query.trim().length >= 2 ? (searchLoading ? "SEARCHING…" : catalogResults.length + " RESULTS") : "SEARCH TO EXPLORE"}</span></div>{searchLoading ? <div className="no-results">Searching the international music catalog…</div> : searchError ? <div className="no-results">{searchError}</div> : query.trim().length < 2 ? <div className="no-results">Type at least 2 characters to search worldwide music metadata.</div> : searchType === "track" ? visibleTracks.length ? <TrackList items={visibleTracks} activeTrack={activeTrack} playing={playing} favorites={favorites} onPlay={playTrack} onFavorite={toggleFavorite}/> : <div className="no-results">No songs found.</div> : searchType === "artist" ? <div className="artist-grid">{catalogResults.map(artist => <button className="artist-card" key={artist.id} onClick={() => openArtist(artist)}><span className="artist-avatar">{artist.name?.slice(0,1)}</span><strong>{artist.name}</strong><small>{[artist.type,artist.country,artist.disambiguation].filter(Boolean).join(" · ") || "Artist"}</small></button>)}</div> : <div className="album-grid">{catalogResults.map(album => <button className="catalog-card" key={album.id} onClick={() => openAlbum(album)}><Artwork color="cover-night" image={album.image}/><strong>{album.title}</strong><small>{[album.artist,album.firstReleaseDate].filter(Boolean).join(" · ")}</small></button>)}</div>}</section>}
          {page !== "Search" && (page === "Library" || page === "Browse") && <section className="section-block results-block"><div className="section-title-row"><div><div className="overline">{page === "Library" ? "SAVED FOR LATER" : "A FEW PLACES TO START"}</div><h2>{page === "Library" ? "Favorite songs" : "Explore music"}</h2></div><span className="subtle-count">{visibleTracks.length} SONGS</span></div>{visibleTracks.length ? <TrackList items={visibleTracks} activeTrack={activeTrack} playing={playing} favorites={favorites} onPlay={playTrack} onFavorite={toggleFavorite}/> : <div className="no-results">No songs found.</div>}</section>}
          <footer className="page-footer"><span>Made for listening.</span><span>MUSICBRAINZ METADATA · YOUTUBE PLAYBACK LATER</span></footer>
        </div>
      </main>

      <div className="mobile-nav">
        <button className={page === "Listen Now" ? "mobile-active" : ""} onClick={() => setPage("Listen Now")}><Home size={19}/><span>Listen</span></button>
        <button className={page === "Browse" ? "mobile-active" : ""} onClick={() => setPage("Browse")}><Compass size={19}/><span>Browse</span></button>
        <button className={page === "Search" ? "mobile-active" : ""} onClick={() => setPage("Search")}><Search size={19}/><span>Search</span></button>
        <button className={page === "Library" ? "mobile-active" : ""} onClick={() => setPage("Library")}><Library size={19}/><span>Library</span></button>
      </div>

      <div className="mini-player">
        <button className="mini-track" onClick={() => setFullPlayer(true)}><Artwork color={activeTrack.color} image={activeTrack.image}/><span className="mini-meta"><strong>{activeTrack.title}</strong><small>{activeTrack.artist}</small></span></button>
        <div className="mini-controls"><button aria-label="Previous" onClick={() => nextTrack(-1)}><SkipBack size={17} fill="currentColor"/></button><button className="mini-play" aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying(!playing)}>{playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button><button aria-label="Next" onClick={() => nextTrack(1)}><SkipForward size={17} fill="currentColor"/></button></div>
        <div className="mini-progress"><span/><i/></div>
        <div className="mini-right"><button aria-label="Queue" onClick={() => setQueueOpen(!queueOpen)}><ListMusic size={18}/></button><button aria-label="Volume"><Volume2 size={18}/></button><button aria-label="Open player" onClick={() => setFullPlayer(true)}><ChevronDown size={18}/></button></div>
      </div>

      {queueOpen && <div className="queue-popover"><div className="queue-head"><strong>Playing next</strong><button onClick={() => setQueueOpen(false)}><X size={16}/></button></div>{tracks.slice(0, 4).map(t => <button className="queue-item" key={t.id} onClick={() => {playTrack(t);setQueueOpen(false);}}><Artwork color={t.color} image={t.image}/><span><strong>{t.title}</strong><small>{t.artist}</small></span><Play size={14}/></button>)}</div>}

      {fullPlayer && <div className="full-player-backdrop"><div className="full-player"><button className="close-full" onClick={() => setFullPlayer(false)}><ChevronDown size={22}/></button><div className="full-player-label">NOW PLAYING</div><Artwork color={activeTrack.color} className="full-art"/><div className="full-track-info"><div><h2>{activeTrack.title}</h2><p>{activeTrack.artist}</p></div><button onClick={() => toggleFavorite(activeTrack.id)}><Heart size={22} fill={favorites.includes(activeTrack.id) ? "currentColor" : "none"}/></button></div><div className="full-progress"><span/><div><small>1:24</small><small>{activeTrack.duration}</small></div></div><div className="full-controls"><button><Shuffle size={19}/></button><button onClick={() => nextTrack(-1)}><SkipBack size={25} fill="currentColor"/></button><button className="full-play" onClick={() => setPlaying(!playing)}>{playing ? <Pause size={25} fill="currentColor"/> : <Play size={25} fill="currentColor"/>}</button><button onClick={() => nextTrack(1)}><SkipForward size={25} fill="currentColor"/></button><button><Repeat size={19}/></button></div><div className="full-volume"><Volume2 size={17}/><div><span/></div><MoreHorizontal size={18}/></div><div className="demo-note">Preview interface · Audio provider will be connected later</div></div></div>}
    </div>
  );
}

function TrackList({ items, activeTrack, playing, favorites, onPlay, onFavorite }) {
  return <div className="track-list">{items.map((track, index) => <div className="track-row" key={track.id}><span className="track-index">{String(index + 1).padStart(2, "0")}</span><button className="track-art-button" onClick={() => onPlay(track)}><Artwork color={track.color} image={track.image}/><span className="art-play"><Play size={14} fill="currentColor"/></span></button><button className="track-text" onClick={() => onPlay(track)}><strong>{track.title}</strong><small>{track.artist}</small></button><span className="track-album">{track.album}</span><button className={favorites.includes(track.id) ? "favorite-button is-favorite" : "favorite-button"} onClick={() => onFavorite(track.id)} aria-label="Toggle favorite"><Heart size={17} fill={favorites.includes(track.id) ? "currentColor" : "none"}/></button><span className="track-time"><Clock3 size={13}/>{track.duration}</span><button className="more-button" aria-label="More options"><MoreHorizontal size={18}/></button></div>)}</div>;
}
