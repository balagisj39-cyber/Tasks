import { useEffect, useState } from "react";
import Card from "./components/Card";

const GENRE_TAGS = ["All", "Action", "Adventure", "Comedy", "Drama", "Fantasy", "Sci-Fi"];
const STORAGE_KEY = "anime_explorer_favorites";
const ANILIST_ENDPOINT = "https://graphql.anilist.co";

const ANIME_QUERY = `
  query ($page: Int, $perPage: Int, $search: String, $sort: [MediaSort]) {
    Page(page: $page, perPage: $perPage) {
      media(type: ANIME, isAdult: false, search: $search, sort: $sort) {
        id
        title {
          romaji
          english
        }
        coverImage {
          large
        }
        averageScore
        format
        episodes
        genres
        description(asHtml: false)
      }
    }
  }
`;

function normalizeAnime(media) {
  return {
    mal_id: media.id,
    title: media.title?.romaji || media.title?.english || "Untitled",
    title_english: media.title?.english || media.title?.romaji || "Untitled",
    images: {
      jpg: {
        large_image_url: media.coverImage?.large || "",
      },
    },
    score: media.averageScore ? (media.averageScore / 10).toFixed(1) : null,
    type: media.format || "TV",
    episodes: media.episodes,
    genres: (media.genres || []).map((name, index) => ({
      mal_id: `${media.id}-${index}`,
      name,
    })),
    synopsis: media.description || "No synopsis available.",
  };
}

export default function App() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");

      const trimmedQuery = searchQuery.trim();
      const variables = trimmedQuery
        ? { page: 1, perPage: 24, search: trimmedQuery, sort: ["SEARCH_MATCH"] }
        : { page: 1, perPage: 24, sort: ["POPULARITY_DESC"] };

      try {
        const response = await fetch(ANILIST_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ query: ANIME_QUERY, variables }),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`API error (${response.status}): Could not fetch anime.`);
        }

        const json = await response.json();
        if (json.errors?.length) {
          throw new Error(json.errors[0].message || "GraphQL error while loading anime.");
        }

        const mediaList = json.data?.Page?.media || [];
        const uniqueItems = Array.from(
          new Map(mediaList.map((entry) => [entry.id, normalizeAnime(entry)])).values()
        );
        setItems(uniqueItems);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Something went wrong while loading data.");
        }
      } finally {
        setLoading(false);
      }
    }, 500);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  function handleToggleFavorite(id) {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  }

  const filteredItems = items.filter((item) => {
    const matchesCategory =
      selectedCategory === "All" ||
      item.genres?.some((g) => g.name.toLowerCase() === selectedCategory.toLowerCase());

    const matchesFavorite = !showFavoritesOnly || favorites.includes(item.mal_id);

    return matchesCategory && matchesFavorite;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white">
                Anime Explorer
              </h1>
              <p className="text-xs text-slate-400">
                Live catalog powered by AniList API • {favorites.length} bookmarked
              </p>
            </div>

            <div className="flex flex-1 gap-2 sm:max-w-md">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search anime titles..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowFavoritesOnly((prev) => !prev)}
                className={`shrink-0 rounded-lg border px-3.5 py-2 text-sm font-semibold transition ${
                  showFavoritesOnly
                    ? "border-rose-500 bg-rose-500 text-white"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600"
                }`}
              >
                ♥ Favorites ({favorites.length})
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {GENRE_TAGS.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  selectedCategory === category
                    ? "bg-sky-500 text-slate-950"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {loading && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-96 animate-pulse rounded-xl border border-slate-800 bg-slate-900"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-6 text-center text-sm text-rose-300">
            {error}
          </div>
        )}

        {!loading && !error && filteredItems.length === 0 && (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center">
            <p className="text-base font-semibold text-slate-200">
              No matching results found
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Try clearing your search, switching genre tags, or disabling the Favorites filter.
            </p>
          </div>
        )}

        {!loading && !error && filteredItems.length > 0 && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredItems.map((anime) => (
              <Card
                key={anime.mal_id}
                item={anime}
                isFavorite={favorites.includes(anime.mal_id)}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}