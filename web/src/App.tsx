import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './state/AppContext';
import { Shell } from './components/Shell';
import { QuiltBoard } from './pages/QuiltBoard';
import { CollectionPoints } from './pages/CollectionPoints';
import { MyRun } from './pages/MyRun';
import { Shelters } from './pages/Shelters';
import { LogDonation } from './pages/LogDonation';
import { NightDesk } from './pages/NightDesk';
import { DemoDirector } from './pages/DemoDirector';
import { BehindTheStitches } from './pages/BehindTheStitches';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AppProvider>
        <Shell>
          <Routes>
            <Route path="/" element={<QuiltBoard />} />
            <Route path="/points" element={<CollectionPoints />} />
            <Route path="/run" element={<MyRun />} />
            <Route path="/shelters" element={<Shelters />} />
            <Route path="/log" element={<LogDonation />} />
            <Route path="/desk" element={<NightDesk />} />
            <Route path="/demo" element={<DemoDirector />} />
            <Route path="/behind" element={<BehindTheStitches />} />
          </Routes>
        </Shell>
      </AppProvider>
    </BrowserRouter>
  );
};

export default App;
