import { Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage';
import AnalysisPage from './pages/AnalysisPage';
import StructurePage from './pages/StructurePage';
import EditorPage from './pages/EditorPage';
import ComposePage from './pages/ComposePage';

function App() {
  return (
    <div className="min-h-screen bg-slate-900">
      <header className="border-b border-slate-700 bg-slate-800/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <a href="/" className="text-lg font-bold text-white hover:text-primary-400 transition">
            爆款结构迁移引擎
          </a>
          <nav className="flex gap-4 text-sm text-slate-400">
            <a href="/" className="hover:text-white transition">项目</a>
          </nav>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/project/:id/analyze" element={<AnalysisPage />} />
          <Route path="/project/:id/structure" element={<StructurePage />} />
          <Route path="/project/:id/editor" element={<EditorPage />} />
          <Route path="/project/:id/compose" element={<ComposePage />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
