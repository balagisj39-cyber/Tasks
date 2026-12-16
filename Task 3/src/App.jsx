import { useEffect, useRef, useState } from "react";
import Card from "./components/Card";

const GENRE_TAGS = ["All", "Action", "Adventure", "Comedy", "Drama", "Fantasy", "Sci-Fi"];
const FORMAT_OPTIONS = ["All", "TV", "MOVIE", "OVA"];
const SORT_OPTIONS = [
  { label: "Most Popular", value: "POPULARITY_DESC" },
  { label: "Top Rated", value: "SCORE_DESC" },
  { label: "Trending Now", value: "TRENDING_DESC" },
  { label: "Newest Releases", value: "START_DATE_DESC" },
];

const STORAGE_KEY = "anime_explorer_favorites";
const ANILIST_ENDPOINT = "https://graphql.anilist.co";

const ANIME_QUERY = `
  query ($page: Int, $perPage: Int, $search: String, $sort: [MediaSort], $format: MediaFormat) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        hasNextPage
      }
      media(type: ANIME, isAdult: false, search: $search, sort: $sort, format: $format) {
        id
        title {
          romaji
          english
        }
        coverImage {
          large
          medium
        }
        bannerImage
        averageScore
        popularity
        format
        status
        season
        seasonYear
        episodes
        genres
        studios(isMain: true) {
          nodes {
            name
          }
        }
        trailer {
          id
          site
        }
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
        image_url: media.coverImage?.medium || "",
      },
    },
    bannerImage: media.bannerImage || null,
    score: media.averageScore ? (media.averageScore / 10).toFixed(1) : null,
    popularity: media.popularity || 0,
    type: media.format || "TV",
    status: media.status ? media.status.replace(/_/g, " ") : "Unknown",
    season: media.season || "",
    year: media.seasonYear,
    episodes: media.episodes,
    studio: media.studios?.nodes?.[0]?.name || "Unknown Studio",
    trailerUrl:
      media.trailer?.site === "youtube" && media.trailer?.id
        ? `https://www.youtube.com/watch?v=${media.trailer.id}`
        : null,
    genres: (media.genres || []).map((name, index) => ({
      mal_id: `${media.id}-${index}`,
      name,
    })),
    synopsis: media.description || "No synopsis available.",
  };
}

export default function App() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedFormat, setSelectedFormat] = useState("All");
  const [sortBy, setSortBy] = useState("POPULARITY_DESC");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  // Interactive Modal & Toast states
  const [selectedAnime, setSelectedAnime] = useState(null);
  const [toastMessage, setToastMessage] = useState("");

  // Suggestion bar states
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);

  const searchContainerRef = useRef(null);
  const searchInputRef = useRef(null);
  const toastTimerRef = useRef(null);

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

  // Global keyboard shortcuts ('/' to search, 'Escape' to close modal/dropdown)
  useEffect(() => {
    function handleGlobalKeyDown(e) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setSelectedAnime(null);
        setShowSuggestions(false);
      }
    }
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  // Close suggestion dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target)
      ) {
        setShowSuggestions(false);
        setActiveSuggestionIndex(-1);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Reset to page 1 when search, format, or sort changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedFormat, sortBy]);

  // Fetch main catalog grid
  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      if (page === 1) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }
      setError("");

      const trimmedQuery = searchQuery.trim();
      const variables = {
        page,
        perPage: 24,
        sort: trimmedQuery ? ["SEARCH_MATCH", sortBy] : [sortBy],
        ...(trimmedQuery ? { search: trimmedQuery } : {}),
        ...(selectedFormat !== "All" ? { format: selectedFormat } : {}),
      };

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

        const pageData = json.data?.Page;
        const normalizedList = (pageData?.media || []).map(normalizeAnime);
        setHasNextPage(Boolean(pageData?.pageInfo?.hasNextPage));

        setItems((prev) => {
          const combined = page === 1 ? normalizedList : [...prev, ...normalizedList];
          return Array.from(
            new Map(combined.map((entry) => [entry.mal_id, entry])).values()
          );
        });
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Something went wrong while loading data.");
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    }, page === 1 ? 400 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, selectedFormat, sortBy, page]);

  // Fetch live autocomplete suggestions when typing 2+ characters
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingSuggestions(true);
      try {
        const response = await fetch(ANILIST_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            query: ANIME_QUERY,
            variables: {
              page: 1,
              perPage: 6,
              search: trimmed,
              sort: ["SEARCH_MATCH"],
            },
          }),
          signal: controller.signal,
        });

        if (!response.ok) return;
        const json = await response.json();
        const mediaList = json.data?.Page?.media || [];
        setSuggestions(mediaList.map(normalizeAnime));
        setActiveSuggestionIndex(-1);
      } catch (err) {
        if (err.name !== "AbortError") {
          setSuggestions([]);
        }
      } finally {
        setLoadingSuggestions(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  function triggerToast(message) {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage("");
    }, 2600);
  }

  function handleSelectSuggestion(anime) {
    const chosenTitle = anime.title_english || anime.title;
    setSearchQuery(chosenTitle);
    setSelectedCategory("All");
    setShowFavoritesOnly(false);
    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);
  }

  function handleSearchKeyDown(e) {
    if (!showSuggestions || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestionIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestionIndex((prev) =>
        prev > 0 ? prev - 1 : suggestions.length - 1
      );
    } else if (e.key === "Enter" && activeSuggestionIndex >= 0) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[activeSuggestionIndex]);
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
      setActiveSuggestionIndex(-1);
    }
  }

  function handleToggleFavorite(anime) {
    const id = anime.mal_id;
    const title = anime.title_english || anime.title;
    const exists = favorites.includes(id);

    setFavorites((prev) =>
      exists ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );

    triggerToast(
      exists
        ? `Removed "${title}" from Favorites`
        : `Saved "${title}" to Favorites ♥`
    );
  }

  function handleResetFilters() {
    setSearchQuery("");
    setSelectedCategory("All");
    setSelectedFormat("All");
    setSortBy("POPULARITY_DESC");
    setShowFavoritesOnly(false);
  }

  const filteredItems = items.filter((item) => {
    const matchesCategory =
      selectedCategory === "All" ||
      item.genres?.some((g) => g.name.toLowerCase() === selectedCategory.toLowerCase());

    const matchesFavorite = !showFavoritesOnly || favorites.includes(item.mal_id);

    return matchesCategory && matchesFavorite;
  });

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedCategory !== "All" ||
    selectedFormat !== "All" ||
    showFavoritesOnly;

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
                Powered by AniList • {favorites.length} bookmarked • Press{" "}
                <kbd className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300">
                  /
                </kbd>{" "}
                to search
              </p>
            </div>

            <div className="flex flex-1 gap-2 sm:max-w-md">
              {/* Search Bar + Suggestion Dropdown */}
              <div ref={searchContainerRef} className="relative flex-1">
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowSuggestions(true);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search anime titles..."
                  aria-label="Search anime titles"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pr-8 pl-3.5 text-sm text-white placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                />

                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSuggestions([]);
                      setShowSuggestions(false);
                    }}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
                  >
                    ✕
                  </button>
                )}

                {showSuggestions && searchQuery.trim().length >= 2 && (
                  <div className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
                    {loadingSuggestions ? (
                      <div className="px-4 py-3 text-xs text-slate-400">
                        Searching suggestions...
                      </div>
                    ) : suggestions.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-slate-400">
                        No quick matches for "{searchQuery.trim()}"
                      </div>
                    ) : (
                      <ul role="listbox" className="divide-y divide-slate-800/80">
                        {suggestions.map((anime, index) => (
                          <li key={anime.mal_id}>
                            <button
                              type="button"
                              onClick={() => handleSelectSuggestion(anime)}
                              className={`flex w-full items-center gap-3 px-3 py-2 text-left transition ${
                                index === activeSuggestionIndex
                                  ? "bg-sky-500/20 text-white"
                                  : "hover:bg-slate-800/90"
                              }`}
                            >
                              <img
                                src={
                                  anime.images.jpg.image_url ||
                                  anime.images.jpg.large_image_url
                                }
                                alt=""
                                className="h-11 w-8 shrink-0 rounded bg-slate-800 object-cover"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-slate-100">
                                  {anime.title_english || anime.title}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">
                                  {anime.type}
                                  {anime.year ? ` • ${anime.year}` : ""}
                                  {anime.score ? ` • ★ ${anime.score}` : ""}
                                </p>
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowFavoritesOnly((prev) => !prev)}
                className={`shrink-0 rounded-lg border px-3.5 py-2 text-sm font-semibold transition active:scale-95 ${
                  showFavoritesOnly
                    ? "border-rose-500 bg-rose-500 text-white"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600"
                }`}
              >
                ♥ Favorites ({favorites.length})
              </button>
            </div>
          </div>

          {/* Genre Pills + Sort & Format Bar */}
          <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-2">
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

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedFormat}
                onChange={(e) => setSelectedFormat(e.target.value)}
                aria-label="Filter by format"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 focus:border-sky-500 focus:outline-none"
              >
                {FORMAT_OPTIONS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    Format: {fmt}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort anime"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 focus:border-sky-500 focus:outline-none"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    Sort: {option.label}
                  </option>
                ))}
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:border-slate-500 hover:text-white"
                >
                  Reset
                </button>
              )}
            </div>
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
              Try clearing your search, switching genre/format filters, or disabling Favorites.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                Reset All Filters
              </button>
            )}
          </div>
        )}

        {!loading && !error && filteredItems.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {filteredItems.map((anime) => (
                <Card
                  key={anime.mal_id}
                  item={anime}
                  isFavorite={favorites.includes(anime.mal_id)}
                  onToggleFavorite={handleToggleFavorite}
                  onSelectAnime={setSelectedAnime}
                  onSelectGenre={(genreName) => {
                    if (GENRE_TAGS.includes(genreName)) {
                      setSelectedCategory(genreName);
                    } else {
                      setSearchQuery(genreName);
                    }
                  }}
                />
              ))}
            </div>

            {hasNextPage && !showFavoritesOnly && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => setPage((prev) => prev + 1)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-6 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-sky-500 hover:text-sky-400 disabled:opacity-50"
                >
                  {loadingMore ? "Loading more..." : "Load More Anime"}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Interactive Detail Modal */}
      {selectedAnime && (
        <div
          onClick={() => setSelectedAnime(null)}
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
          >
            {/* Banner Header */}
            <div className="relative h-44 w-full overflow-hidden bg-slate-800">
              {selectedAnime.bannerImage ? (
                <img
                  src={selectedAnime.bannerImage}
                  alt=""
                  className="h-full w-full object-cover opacity-60"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-r from-sky-900/50 via-slate-900 to-rose-900/40" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />

              <button
                type="button"
                onClick={() => setSelectedAnime(null)}
                aria-label="Close modal"
                className="absolute top-3 right-3 rounded-full bg-slate-950/80 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-slate-800 hover:text-white"
              >
                ✕ Close
              </button>
            </div>

            {/* Modal Content */}
            <div className="relative -mt-16 px-6 pb-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
                <img
                  src={selectedAnime.images.jpg.large_image_url}
                  alt={selectedAnime.title}
                  className="h-44 w-32 shrink-0 rounded-xl border-2 border-slate-800 object-cover shadow-xl"
                />

                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-semibold text-sky-400">
                      {selectedAnime.type}
                    </span>
                    <span>{selectedAnime.status}</span>
                    {selectedAnime.year && (
                      <span>
                        • {selectedAnime.season} {selectedAnime.year}
                      </span>
                    )}
                    {selectedAnime.episodes && (
                      <span>• {selectedAnime.episodes} episodes</span>
                    )}
                  </div>

                  <h2 className="mt-1.5 text-xl font-extrabold text-white sm:text-2xl">
                    {selectedAnime.title_english || selectedAnime.title}
                  </h2>

                  <p className="mt-1 text-xs text-slate-400">
                    Studio:{" "}
                    <span className="font-semibold text-slate-200">
                      {selectedAnime.studio}
                    </span>
                    {selectedAnime.score && (
                      <span className="ml-3 font-semibold text-amber-400">
                        ★ {selectedAnime.score} / 10
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {selectedAnime.genres.map((genre) => (
                  <span
                    key={genre.mal_id}
                    className="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-sky-300"
                  >
                    {genre.name}
                  </span>
                ))}
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-300">
                {selectedAnime.synopsis}
              </p>

              <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => handleToggleFavorite(selectedAnime)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    favorites.includes(selectedAnime.mal_id)
                      ? "bg-rose-500 text-white hover:bg-rose-600"
                      : "bg-slate-800 text-slate-100 hover:bg-slate-700"
                  }`}
                >
                  {favorites.includes(selectedAnime.mal_id)
                    ? "♥ Saved in Favorites"
                    : "♡ Add to Favorites"}
                </button>

                {selectedAnime.trailerUrl && (
                  <a
                    href={selectedAnime.trailerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
                  >
                    ▶ Watch Trailer
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed right-5 bottom-5 z-50 rounded-xl border border-slate-700 bg-slate-900/95 px-4 py-3 text-xs font-semibold text-white shadow-2xl backdrop-blur">
          {toastMessage}
        </div>
      )}
    </div>
  );
}