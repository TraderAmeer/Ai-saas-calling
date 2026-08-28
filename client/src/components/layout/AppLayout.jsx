import React from 'react';
import { Outlet } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import Sidebar from './Sidebar';
import Header from './Header';
import Breadcrumbs from './Breadcrumbs';
import CommandPalette from '../ui/CommandPalette';
import {
  selectCommandPaletteOpen,
  setCommandPaletteOpen,
} from '../../app/store/slices/uiSlice';

export const AppLayout = () => {
  const dispatch = useDispatch();
  const commandPaletteOpen = useSelector(selectCommandPaletteOpen);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Navigation */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header />
        <Breadcrumbs />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Global Command Palette (Cmd+K) */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => dispatch(setCommandPaletteOpen(false))}
      />
    </div>
  );
};

export default AppLayout;
