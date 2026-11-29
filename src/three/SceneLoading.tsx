/** Silhouette d'attente d'une scène 3D (boîtier qui miroite et son libellé). */
export function SceneLoadingArt({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="ibox-shimmer h-40 w-28 rounded-2xl" />
      <span className="text-[0.85rem] font-bold text-ink-soft">{label}</span>
    </div>
  );
}
