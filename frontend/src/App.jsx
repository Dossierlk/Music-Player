import { useState } from "react";
import { AudioLines, Search, Play, Disc3, Music2, Headphones, ArrowUpRight, X, ExternalLink } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";
const suggestions = ["The Weeknd", "Frank Ocean", "Billie Eilish", "Yeat"];

export default function App() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [matchingId, setMatchingId] = useState("");
  const [matchError, setMatchError] = useState("");
  const [candidateSet, setCandidateSet] = useState(null);
  const [player, setPlayer] = useState(null);

  async function searchMusic(event) {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    setLoading(true);
    setError("");
    setMatchError("");
    setCandidateSet(null);
    try {
      const response = await fetch(`${API_BASE}/api/search?q=${encodeURIComponent(value)}`);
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

  async function findPlayback(track) {
    setMatchingId(track.id);
    setMatchError("");
    setCandidateSet(null);
    try {
      const artist = formatArtist(track.artistCredit).trim();
      const params = new URLSearchParams({
        mbid: track.id,
        title: track.title,
        artist,
        duration: String(track.length || 0)
      });
      const response = await fetch(`${API_BASE}/api/match?${params}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not find a playback source.");
      if (data.match) {
        setPlayer({ track, videoId: data.match.videoId, source: data.match });
      } else if (data.candidates?.length) {
        setCandidateSet({ track, candidates: data.candidates });
        setMatchError("No high-confidence match. Review the possible results before playing.");
      } else {
        setMatchError("No suitable YouTube result was found for this recording.");
      }
    } catch (err) {
      setMatchError(err.message || "Matching failed.");
    } finally {
      setMatchingId("");
    }
  }

  function chooseCandidate(candidate) {
    setPlayer({ track: candidateSet.track, videoId: candidate.videoId, source: candidate });
    setCandidateSet(null);
    setMatchError("");
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#"><span className="brand-mark"><AudioLines size={19} /></span><span>MUSIC</span></a>
        <div className="side-label">YOUR SPACE</div>
        <a className="nav-item active" href="#"><Search size={17} /> Discover</a>
        <a className="nav-item" href="#library"><Disc3 size={17} /> Library</a>
        <div className="sidebar-bottom"><div className="mini-note"><Headphones size={18}/><span>Good sound.<br/>No noise.</span></div><span className="version">EARLY ACCESS · 0.2</span></div>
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
          <div className="suggestions"><span>TRY</span>{suggestions.map((item) => <button type="button" key={item} onClick={() => setQuery(item)}>{item}</button>)}</div>
        </section>

        <section className="results-section">
          <div className="section-heading"><div><span className="eyebrow">EXPLORE THE CATALOG</span><h2>{results.length ? "Search results" : "Start with a search"}</h2></div><span className="result-count">{results.length ? `${results.length} RECORDINGS` : "MUSICBRAINZ"}</span></div>
          {error && <p className="message">{error}</p>}
          {matchError && <p className="message">{matchError}</p>}
          {!results.length && !error && <div className="empty-state"><div className="empty-icon"><Music2 size={25}/></div><span>Your next favorite track is out there.</span><small>Search above to explore the MusicBrainz catalog.</small></div>}
          <div className="track-list">
            {results.map((track) => {
              const artist = formatArtist(track.artistCredit) || "Unknown artist";
              const releaseId = track.releases?.[0]?.id;
              const artwork = releaseId ? `https://coverartarchive.org/release/${releaseId}/front-250` : "";
              return <article className="track-row" key={track.id}>
                <div className="track-art">{artwork && <img src={artwork} alt="" loading="lazy" onError={(e) => e.currentTarget.remove()}/>}<Disc3 className="fallback-icon" size={20}/></div>
                <div className="track-info"><strong>{track.title}</strong><span>{artist}</span></div>
                <span className="track-duration">{track.length ? formatDuration(track.length) : "—"}</span>
                <button className="play-button" title="Find playback source" onClick={() => findPlayback(track)} disabled={Boolean(matchingId)}>{matchingId === track.id ? <span className="spinner"/> : <Play size={15}/>}</button>
              </article>;
            })}
          </div>
          {candidateSet && <section className="candidate-panel"><div className="candidate-heading"><div><span className="eyebrow">MATCH REVIEW</span><h3>Choose the right recording</h3></div><button className="icon-button" onClick={() => setCandidateSet(null)} aria-label="Close candidates"><X size={17}/></button></div>{candidateSet.candidates.map((candidate) => <div className="candidate-row" key={candidate.videoId}><div className="candidate-info"><strong>{candidate.title}</strong><span>{candidate.channelTitle} · {Math.round(candidate.confidence * 100)}% match</span></div><button className="candidate-play" onClick={() => chooseCandidate(candidate)}>Play <Play size={13}/></button></div>)}</section>}
        </section>

        {player && <section className="player-section"><div className="player-heading"><div><span className="eyebrow">NOW PLAYING · YOUTUBE</span><h2>{player.track.title}</h2><p>{formatArtist(player.track.artistCredit)}</p></div><button className="icon-button" onClick={() => setPlayer(null)} aria-label="Close player"><X size={18}/></button></div><div className="video-frame"><iframe src={`https://www.youtube.com/embed/${encodeURIComponent(player.videoId)}?playsinline=1`} title={`YouTube player: ${player.track.title}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div><div className="player-footnote">Playback is provided by YouTube. The embedded player and its controls remain visible.</div></section>}

        <footer><span>Built for the love of music.</span><span>METADATA BY MUSICBRAINZ <span className="dot">·</span> PLAYBACK BY YOUTUBE</span></footer>
      </section>
    </main>
  );
}

function formatDuration(ms) {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function formatArtist(credits = []) {
  return credits.map((credit) => `${credit.name || ""}${credit.joinphrase || ""}`).join("").trim();
}
