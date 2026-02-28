interface CategorySelectorProps {
    categories: string[];
    selectedCategory: string | null;
    onSelect: (category: string | null) => void;
}

export function CategorySelector({ categories, selectedCategory, onSelect }: CategorySelectorProps) {
    return (
        <div className="category-selector">
            <button
                className={`category-chip ${selectedCategory === null ? 'active' : ''}`}
                onClick={() => onSelect(null)}
            >
                All
            </button>
            {categories.map(category => (
                <button
                    key={category}
                    className={`category-chip ${selectedCategory === category ? 'active' : ''}`}
                    onClick={() => onSelect(category)}
                >
                    {category}
                </button>
            ))}
        </div>
    );
}
