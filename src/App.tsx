import { useState } from 'react';
import { Navbar, type AppView } from './components/Navbar';
import { useBuild } from './hooks/useBuild';
import { Builder } from './pages/Builder';
import { BuildReview } from './pages/BuildReview';
import { SavedBuilds } from './pages/SavedBuilds';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('builder');
  const [jumpStageIndex, setJumpStageIndex] = useState<number>(0);
  const [builderKey, setBuilderKey] = useState<number>(0);

  const {
    build,
    activeBuildName,
    savedBuilds,
    compatibility,
    totalInr,
    completedCategories,
    remainingCategories,
    selectProduct,
    updateQuantity,
    removeProduct,
    resetBuild,
    loadSerializedBuild,
    saveCurrentBuild,
    deleteSavedBuild,
    duplicateSavedBuild,
  } = useBuild();

  const navigate = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditStage = (stageIndex: number) => {
    setJumpStageIndex(stageIndex);
    setBuilderKey((k) => k + 1);
    setActiveView('builder');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadSaved = (
    selections: Record<string, { productId: string; quantity: number }>,
    name: string,
  ) => {
    loadSerializedBuild(selections, name);
    setJumpStageIndex(0);
    setBuilderKey((k) => k + 1);
    setActiveView('builder');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#08090D] text-[#F5F7FF]">
      <Navbar
        activeView={activeView}
        totalInr={totalInr}
        savedCount={savedBuilds.length}
        completedCount={completedCategories.length}
        onNavigate={navigate}
      />

      {activeView === 'builder' && (
        <Builder
          key={builderKey}
          build={build}
          activeBuildName={activeBuildName}
          totalInr={totalInr}
          compatibility={compatibility}
          completedCategories={completedCategories}
          remainingCategories={remainingCategories}
          onSelectProduct={selectProduct}
          onUpdateQuantity={updateQuantity}
          onRemoveProduct={removeProduct}
          onResetBuild={resetBuild}
          onSaveBuild={(name) => saveCurrentBuild(name)}
          onOpenSavedBuilds={() => navigate('saved')}
          onOpenReview={() => navigate('review')}
          initialStageIndex={jumpStageIndex}
        />
      )}

      {activeView === 'saved' && (
        <SavedBuilds
          savedBuilds={savedBuilds}
          onLoadBuild={handleLoadSaved}
          onDuplicateBuild={duplicateSavedBuild}
          onDeleteBuild={deleteSavedBuild}
          onBackToBuilder={() => navigate('builder')}
        />
      )}

      {activeView === 'review' && (
        <BuildReview
          build={build}
          buildName={activeBuildName}
          totalInr={totalInr}
          compatibility={compatibility}
          onEditStage={handleEditStage}
          onSelectProduct={selectProduct}
          onSaveBuild={(name) => saveCurrentBuild(name)}
          onBackToBuilder={() => navigate('builder')}
        />
      )}

      <footer className="no-print border-t border-white/8 bg-[#08090D] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1600px] flex-col items-start justify-between gap-2 text-xs text-[#9CA3AF] sm:flex-row sm:items-center">
          <div>
            <span className="font-display font-semibold text-[#F5F7FF]">RigForge</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Build Your Ultimate Gaming Rig.</span>
          </div>
          <div>Illustrative demo catalog and INR estimates · Builds save locally in your browser.</div>
        </div>
      </footer>
    </div>
  );
}
