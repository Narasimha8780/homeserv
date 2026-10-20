import React from 'react';
import { useApp } from '../../context/AppContext';
import type { Captain } from '../../types';
import { HomeView } from './HomeView';
import { CategoryView } from './CategoryView';

// Home ⇄ category page, kept in sync with browser history so the browser / Android
// Back button returns from a category to the home grid.
export const CaptainDirectory: React.FC<{
  onOpenProfile: (captain: Captain) => void;
  onOpenCity: () => void;
}> = ({ onOpenProfile, onOpenCity }) => {
  const { selectedCategoryId, setSelectedCategoryId, setSearchQuery } = useApp();

  const openCategory = (id: string) => {
    setSearchQuery('');
    setSelectedCategoryId(id);
    window.scrollTo({ top: 0 });
  };

  const goBack = () => setSelectedCategoryId(null);

  if (selectedCategoryId) {
    return <CategoryView key={selectedCategoryId} categoryId={selectedCategoryId} onBack={goBack} onOpenProfile={onOpenProfile} />;
  }
  return <HomeView onOpenCategory={openCategory} onOpenProfile={onOpenProfile} onOpenCity={onOpenCity} />;
};
