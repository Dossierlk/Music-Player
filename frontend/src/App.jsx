import { useState } from "react";
import { AudioLines, Search, Play, Disc3, Music2, Headphones, ArrowUpRight } from "lucide-react";

const suggestions = ["The Weeknd", "Frank Ocean", "Billie Eilish", "Yeat"];

export default function App() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function searchMusic(event) {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(value)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Search failed");
      setResults(data.recordings || []);
      if (!data.recordings?.length) setError("No recordings found. Try another search.");
    } catch (err) {
      setError(err.message || "Something went wrong.");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#"><span className="brand-mark"><AudioLines size={19} /></span><span>MUSIC</span></a>
        <div className="side-label">YOUR SPACE</div>
        <a className="nav-item active" href="#"><Search size={17} /> Discover</a>
        <a className="nav-item" href="#library"><Disc3 size={17} /> Library</a>
        <div className="sidebar-bottom"><div className="mini-note"><Headphones size={18}/><span>Good sound.<br/>No noise.</span></div><span className="version">EARLY ACCESS · 0.1</span></div>
      </aside>

      <section className="main-content">
        <header className="topbar"><span className="eyebrow">A WORLD OF MUSIC</span><span className="status"><i/> PREVIEW</span></header>
        <section className="hero">
          <div className="hero-kicker"><span/> MUSIC, WITHOUT THE NOISE</div>
          <h1>Find the sound<br/><em>that moves you.</em></h1>
          <p>Explore recordings, artists and releases from around the world.</p>
          <form className="search-box" onSubmit={searchMusic}>
            <Search size={20}/>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search songs, artists, albums..." aria-label="Search music"/>
            <button type="submit" disabled={loading}>{loading ? "Searching…" : "Search"} <ArrowUpRight size={16}/></button>
          </form>
          <div className="suggestions"><span>TRY</span>{suggestions.map((item) => <button key={item} onClick={() => {setQuery(item);}}>{item}</button>)}</div>
        </section>

        <section className="results-section">
          <div className="section-heading"><div><span className="eyebrow">EXPLORE THE CATALOG</span><h2>{results.length ? "Search results" : "Start with a search"}</h2></div><span className="result-count">{results.length ? `${results.length} RECORDINGS` : "MUSICBRAINZ"}</span></div>
          {error && <p className="message">{error}</p>}
          {!results.length && !error && <div className="empty-state"><div className="empty-icon"><Music2 size={25}/></div><span>Your next favorite track is out there.</span><small>Search above to explore the MusicBrainz catalog.</small></div>}
          <div className="track-list">
            {results.map((track) => <article className="track-row" key={track.id}><div className="track-art"><Disc3 size={20}/></div><div className="track-info"><strong>{track.title}</strong><span>{(track.artistCredit || []).map((a) => a.name).join("") || "Unknown artist"}</span></div><span className="track-duration">{track.length ? formatDuration(track.length) : "—"}</span><button className="play-button" title="Playback matching is coming next" disabled><Play size={15}/></button></article>)}
          </div>
        </section>
        <footer><span>Built for the love of music.</span><span>METADATA BY MUSICBRAINZ <span className="dot">·</span> PLAYBACK INTEGRATIONS COMING NEXT</span></footer>
      </section>
    </main>
  );
}

function formatDuration(ms) {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}