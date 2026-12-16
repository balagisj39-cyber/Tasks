export default function Card({
  item,
  isFavorite,
  onToggleFavorite,
  onSelectAnime,
  onSelectGenre,
}) {
  const imageUrl =
    item.images?.jpg?.large_image_url || item.images?.jpg?.image_url;
  const genres = item.genres?.slice(0, 3) || [];

  return (
    <article
      onClick={() => onSelectAnime(item)}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-lg transition duration-200 hover:-translate-y-1.5 hover:border-sky-500/60 hover:shadow-sky-500/10"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-800">
        <img
          src={imageUrl}
          alt={item.title}
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />

        {item.score && (
          <span className="absolute top-2.5 left-2.5 rounded-md bg-slate-950/85 px-2 py-1 text-xs font-semibold text-amber-400 backdrop-blur">
            ★ {item.score}
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(item);
          }}
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          className={`absolute top-2.5 right-2.5 rounded-full px-2.5 py-1 text-xs font-semibold shadow transition active:scale-95 ${
            isFavorite
              ? "bg-rose-500 text-white"
              : "bg-slate-950/85 text-slate-200 hover:bg-slate-800"
          }`}
        >
          {isFavorite ? "♥ Saved" : "♡ Save"}
        </button>

        <span className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-md bg-sky-500/90 px-2.5 py-1 text-[11px] font-semibold text-slate-950 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          View Details →
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h2 className="line-clamp-1 text-base font-bold text-slate-100 transition group-hover:text-sky-400">
          {item.title_english || item.title}
        </h2>

        <p className="mt-1 text-xs text-slate-400">
          {item.type || "TV"}
          {item.year ? ` • ${item.year}` : ""} •{" "}
          {item.episodes ? `${item.episodes} eps` : "Ongoing"}
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {genres.map((genre) => (
            <button
              key={genre.mal_id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectGenre(genre.name);
              }}
              className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-sky-300 transition hover:bg-sky-500 hover:text-slate-950"
            >
              {genre.name}
            </button>
          ))}
        </div>

        <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-300">
          {item.synopsis || "No synopsis available."}
        </p>
      </div>
    </article>
  );
}