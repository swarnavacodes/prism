import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { toPng } from 'html-to-image'
import './App.css'
import quotesData from './data/quotes.json'
import { useLocalStorage } from './hooks/useLocalStorage'
import { FavoritesModal } from './components/FavoritesModal'
import { CategorySelector } from './components/CategorySelector'
import { Toast } from './components/Toast'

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
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [darkMode, setDarkMode] = useLocalStorage<boolean>('prism-dark-mode', true);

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
      setToast({ message: 'Removed from favorites', type: 'info' });
    } else {
      setFavorites([...favorites, quote]);
      setToast({ message: 'Added to favorites!', type: 'success' });
    }
  };

  const copyQuote = async () => {
    if (!quote) return;
    try {
      const text = `"${quote.content}" — ${quote.author}`;
      await navigator.clipboard.writeText(text);
      setToast({ message: 'Quote copied to clipboard!', type: 'success' });
    } catch (err) {
      console.error('Error copying quote:', err);
      setToast({ message: 'Failed to copy quote', type: 'error' });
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
        setToast({ message: 'Quote shared successfully!', type: 'success' });
      } else {
        const link = document.createElement('a');
        link.download = `prism-wisdom-${Date.now()}.png`;
        link.href = dataUrl;
        link.click();
        setToast({ message: 'Image downloaded! Sharing not natively supported.', type: 'info' });
      }
    } catch (err) {
      console.error('Error sharing image:', err);
      const text = `"${quote.content}" — ${quote.author}`;
      await navigator.clipboard.writeText(text);
      setToast({ message: 'Error capturing image. Quote text copied instead.', type: 'error' });
    } finally {
      setIsSharing(false);
    }
  };

  const isFavorite = quote ? favorites.some(f => f.content === quote.content) : false;

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
    setToast({ message: `${!darkMode ? 'Dark' : 'Light'} mode enabled`, type: 'info' });
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          if (!loading) refresh();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (categories.length > 0) {
            const currentIndex = selectedCategory ? categories.indexOf(selectedCategory) : -1;
            const prevIndex = currentIndex <= 0 ? categories.length - 1 : currentIndex - 1;
            setSelectedCategory(categories[prevIndex]);
          }
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (categories.length > 0) {
            const currentIndex = selectedCategory ? categories.indexOf(selectedCategory) : -1;
            const nextIndex = currentIndex >= categories.length - 1 ? 0 : currentIndex + 1;
            setSelectedCategory(categories[nextIndex]);
          }
          break;
        case 'KeyF':
          if (quote) toggleFavorite();
          break;
        case 'KeyC':
          if (quote) copyQuote();
          break;
        case 'Escape':
          if (showFavorites) setShowFavorites(false);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [refresh, loading, categories, selectedCategory, quote, showFavorites, toggleFavorite, copyQuote]);

  return (
    <div
      ref={containerRef}
      className={`app-container ${fade ? 'fade-in' : 'fade-out'} ${isSharing ? 'sharing' : ''} ${!showControls ? 'hide-ui' : ''} ${darkMode ? 'dark-mode' : 'light-mode'}`}
      style={{ backgroundImage: bgImage ? `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url(${bgImage})` : 'none' }}
    >
      <div className="top-nav">
        <CategorySelector
          categories={categories}
          selectedCategory={selectedCategory}
          onSelect={(cat) => setSelectedCategory(cat)}
        />
        <div className="nav-buttons">
          <button className="nav-icon-button" onClick={toggleDarkMode} title="Toggle dark/light mode">
            {darkMode ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0 .39-.39.39-1.03 0-1.41l-1.06-1.06zm1.06-10.95c.39-.39.39-1.03 0-1.41-.39-.39-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36c.39-.39.39-1.03 0-1.41-.39-.39-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z"/>
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z"/>
              </svg>
            )}
          </button>
          <button className="nav-icon-button" onClick={() => setShowFavorites(true)}>
            My Wisdom ({favorites.length})
          </button>
        </div>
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
                title={isFavorite ? 'Remove from favorites (F)' : 'Add to favorites (F)'}
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill={isFavorite ? "#ff4d4d" : "currentColor"}>
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </button>
              <button className="action-btn" onClick={copyQuote} title="Copy quote to clipboard (C)">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>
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
          {loading ? 'Finding Wisdom...' : 'Refresh Moment (Space)'}
        </button>
      </div>

      {showFavorites && (
        <FavoritesModal
          favorites={favorites}
          onClose={() => setShowFavorites(false)}
          onRemove={(fav) => setFavorites(favorites.filter(f => f.content !== fav.content))}
        />
      )}

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <div className="footer-credits">
        Refracted with Prism for you
      </div>
    </div>
  )
}

export default App
