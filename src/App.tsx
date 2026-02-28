import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { toPng } from 'html-to-image'
import './App.css'
import quotesData from './data/quotes.json'
import { useLocalStorage } from './hooks/useLocalStorage'
import { FavoritesModal } from './components/FavoritesModal'
import { CategorySelector } from './components/CategorySelector'

interface Quote {
  content: string;
  author: string;
  category?: string;
}

function App() {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [bgImage, setBgImage] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [fade, setFade] = useState(true);
  const [favorites, setFavorites] = useLocalStorage<Quote[]>('prism-favorites', []);
  const [showFavorites, setShowFavorites] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [showControls, setShowControls] = useState(true);

  // Use a ref for history to avoid render loops
  const seenHistoryRef = useRef<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsTimerRef = useRef<number | null>(null);

  const resetControlsTimer = useCallback(() => {
    setShowControls(true);
    if (controlsTimerRef.current) window.clearTimeout(controlsTimerRef.current);

    controlsTimerRef.current = window.setTimeout(() => {
      // Don't hide if showing favorites or sharing
      if (!showFavorites && !isSharing) {
        setShowControls(false);
      }
    }, 5000);
  }, [showFavorites, isSharing]);

  useEffect(() => {
    window.addEventListener('mousemove', resetControlsTimer);
    window.addEventListener('touchstart', resetControlsTimer);
    resetControlsTimer();

    return () => {
      window.removeEventListener('mousemove', resetControlsTimer);
      window.removeEventListener('touchstart', resetControlsTimer);
      if (controlsTimerRef.current) window.clearTimeout(controlsTimerRef.current);
    };
  }, [resetControlsTimer]);

  const categories = useMemo(() => {
    const cats = new Set<string>();
    quotesData.forEach(q => {
      if ((q as Quote).category) cats.add((q as Quote).category!);
    });
    return Array.from(cats);
  }, []);

  const fetchQuote = useCallback(() => {
    const filtered = (quotesData as Quote[]).filter(q =>
      !selectedCategory || q.category === selectedCategory
    );

    // Try to find a quote not in seen history
    let pool = filtered.filter(q => !seenHistoryRef.current.includes(q.content));

    // If whole pool seen, reset history for this category
    if (pool.length === 0) {
      pool = filtered;
      seenHistoryRef.current = [];
    }

    const randomIndex = Math.floor(Math.random() * pool.length);
    const selected = pool[randomIndex];

    // Update history ref (doesn't trigger re-render)
    seenHistoryRef.current = [...seenHistoryRef.current.slice(-49), selected.content];

    return selected;
  }, [selectedCategory]);

  const refresh = useCallback(async () => {
    setFade(false);

    // Slight delay for fade-out animation
    setTimeout(() => {
      setLoading(true);
      const newQuote = fetchQuote();
      const newImage = `https://picsum.photos/1920/1080?random=${Date.now()}`;

      setQuote(newQuote);
      setBgImage(newImage);
      setLoading(false);
      setFade(true);
    }, 400);
  }, [fetchQuote]);

  useEffect(() => {
    refresh();
  }, [selectedCategory]); // Re-run when category changes

  const toggleFavorite = () => {
    if (!quote) return;
    const isFavorite = favorites.some(f => f.content === quote.content);
    if (isFavorite) {
      setFavorites(favorites.filter(f => f.content !== quote.content));
    } else {
      setFavorites([...favorites, quote]);
    }
  };

  const shareQuote = async () => {
    if (!quote || !containerRef.current) return;

    setIsSharing(true);
    // Tiny delay to allow React to hide the buttons
    await new Promise(r => setTimeout(r, 100));

    try {
      const dataUrl = await toPng(containerRef.current, {
        quality: 1,
        style: { transform: 'scale(1)' }
      });

      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], `prism-${Date.now()}.png`, { type: 'image/png' });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Prism Wisdom',
          text: `"${quote.content}" — ${quote.author}`,
        });
      } else {
        const link = document.createElement('a');
        link.download = `prism-wisdom-${Date.now()}.png`;
        link.href = dataUrl;
        link.click();
        alert('Image captured! Sharing not natively supported, so it was downloaded instead.');
      }
    } catch (err) {
      console.error('Error sharing image:', err);
      const text = `"${quote.content}" — ${quote.author}`;
      await navigator.clipboard.writeText(text);
      alert('Error capturing image. Quote text copied to clipboard.');
    } finally {
      setIsSharing(false);
    }
  };

  const isFavorite = quote ? favorites.some(f => f.content === quote.content) : false;

  return (
    <div
      ref={containerRef}
      className={`app-container ${fade ? 'fade-in' : 'fade-out'} ${isSharing ? 'sharing' : ''} ${!showControls ? 'hide-ui' : ''}`}
      style={{ backgroundImage: bgImage ? `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url(${bgImage})` : 'none' }}
    >
      <div className="top-nav">
        <CategorySelector
          categories={categories}
          selectedCategory={selectedCategory}
          onSelect={(cat) => setSelectedCategory(cat)}
        />
        <button className="nav-icon-button" onClick={() => setShowFavorites(true)}>
          My Wisdom ({favorites.length})
        </button>
      </div>

      <div className="quote-card">
        {(loading && !isSharing) || !quote ? (
          <div className="loader"></div>
        ) : (
          <>
            <div className="card-actions">
              <button
                className={`action-btn ${isFavorite ? 'active' : ''}`}
                onClick={toggleFavorite}
                title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill={isFavorite ? "#ff4d4d" : "currentColor"}>
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </button>
              <button className="action-btn" onClick={shareQuote} title="Share quote">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z" />
                </svg>
              </button>
            </div>
            <p className="quote-content">"{quote.content}"</p>
            <p className="quote-author">— {quote.author}</p>
            {quote.category && selectedCategory && <span className="quote-tag">#{quote.category}</span>}
          </>
        )}
        <button className="refresh-button" onClick={refresh} disabled={loading}>
          {loading ? 'Finding Wisdom...' : 'Refresh Moment'}
        </button>
      </div>

      {showFavorites && (
        <FavoritesModal
          favorites={favorites}
          onClose={() => setShowFavorites(false)}
          onRemove={(fav) => setFavorites(favorites.filter(f => f.content !== fav.content))}
        />
      )}

      <div className="footer-credits">
        Refracted with Prism for you
      </div>
    </div>
  )
}

export default App
