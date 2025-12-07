export async function fullTextSearchGermany(term: string) {
  // OpenPLZ full text search (works with postal codes, locality names, streets)
  const url = `https://openplzapi.org/de/FullTextSearch?searchTerm=${encodeURIComponent(term)}`;
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) return null;
  const data = await res.json();
  return data;
}
