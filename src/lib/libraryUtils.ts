import { LibraryBook } from '../types/models';

export function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
}

export function filterBooks(
  books: LibraryBook[],
  searchQuery: string,
  selectedCategory: string,
  selectedLanguage: string
): LibraryBook[] {
  const q = searchQuery.trim().toLowerCase();
  return books.filter((b) => {
    if (selectedCategory !== 'All' && b.category !== selectedCategory) return false;
    if (selectedLanguage !== 'All' && b.language !== selectedLanguage) return false;
    if (!q) return true;
    return (
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.description.toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q)
    );
  });
}
