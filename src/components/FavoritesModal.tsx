interface Quote {
    content: string;
    author: string;
    category?: string;
}

interface FavoritesModalProps {
    favorites: Quote[];
    onClose: () => void;
    onRemove: (quote: Quote) => void;
}

export function FavoritesModal({ favorites, onClose, onRemove }: FavoritesModalProps) {
    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h2>My Wisdom</h2>
                    <button className="close-button" onClick={onClose}>&times;</button>
                </div>
                <div className="favorites-list">
                    {favorites.length === 0 ? (
                        <p className="empty-message">No favorites yet. Start collecting wisdom!</p>
                    ) : (
                        favorites.map((fav, index) => (
                            <div key={index} className="favorite-item">
                                <div className="favorite-text">
                                    <p>"{fav.content}"</p>
                                    <span>— {fav.author}</span>
                                </div>
                                <button
                                    className="remove-fav"
                                    onClick={() => onRemove(fav)}
                                    title="Remove from favorites"
                                >
                                    &times;
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
