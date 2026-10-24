const assets = import.meta.glob('../assets/subcategory-icons/*.{png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const icons: Record<string, string> = {};
for (const [path, url] of Object.entries(assets)) {
  const id = path.split('/').pop()!.replace(/\.(png|webp)$/, '');
  if (!icons[id] || path.endsWith('.webp')) icons[id] = url;
}

export function getSubcategoryIconUrl(id: string): string | undefined {
  return icons[id];
}
