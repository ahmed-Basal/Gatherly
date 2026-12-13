'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface BookmarksState {
  savedIds: string[];
  toggleSave: (id: string) => void;
  isSaved: (id: string) => boolean;
}

export const useBookmarks = create<BookmarksState>()(
  persist(
    (set, get) => ({
      savedIds: [],
      toggleSave: (id: string) =>
        set((state) => ({
          savedIds: state.savedIds.includes(id)
            ? state.savedIds.filter((item) => item !== id)
            : [...state.savedIds, id],
        })),
      isSaved: (id: string) => get().savedIds.includes(id),
    }),
    { name: 'gatherly-bookmarks' },
  ),
);
