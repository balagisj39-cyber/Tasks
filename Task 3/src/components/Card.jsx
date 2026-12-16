export default function Card({ item, isFavorite, onToggleFavorite }) {
  const imageUrl =
    item.images?.jpg?.large_image_url || item.images?.jpg?.image_url;
  const genres = item.genres?.slice(0, 3) || [];

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-lg transition hover:-translate-y-1 hover:border-sky-500/50">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-800">
        <img
          src={imageUrl}
          alt={item.title}
          loading="lazy"
          className="h-full w-full object-cover"
        />

        {item.score && (
          <span className="absolute top-2.5 left-2.5 rounded-md bg-slate-950/85 px-2 py-1 text-xs font-semibold text-amber-400 backdrop-blur">
            ★ {item.score}
          </span>
        )}

        <button
          type="button"
          onClick={() => onToggleFavorite(item.mal_id)}
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          className={`absolute top-2.5 right-2.5 rounded-full px-2.5 py-1 text-xs font-semibold shadow transition ${
            isFavorite
              ? "bg-rose-500 text-white"
              : "bg-slate-950/85 text-slate-200 hover:bg-slate-800"
          }`}
        >
          {isFavorite ? "♥ Saved" : "♡ Save"}
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h2 className="line-clamp-1 text-base font-bold text-slate-100">
          {item.title_english || item.title}
        </h2>

        <p className="mt-1 text-xs text-slate-400">
          {item.type || "TV"} • {item.episodes ? `${item.episodes} eps` : "Ongoing"}
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {genres.map((genre) => (
            <span
              key={genre.mal_id}
              className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-sky-300"
            >
              {genre.name}
            </span>
          ))}
        </div>

        <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-300">
          {item.synopsis || "No synopsis available."}
        </p>
      </div>
    </article>
  );
}