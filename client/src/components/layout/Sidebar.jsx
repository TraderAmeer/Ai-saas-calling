import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ChevronLeft, ChevronRight, Mic } from 'lucide-react';
import {
  selectSidebarCollapsed,
  selectMobileSidebarOpen,
  toggleSidebar,
  setMobileSidebarOpen,
} from '../../app/store/slices/uiSlice';
import { NAVIGATION_ITEMS } from '../../constants/navigation';
import Drawer from '../ui/Drawer';
import Badge from '../ui/Badge';
import { twMerge } from 'tailwind-merge';

export const Sidebar = () => {
  const dispatch = useDispatch();
  const location = useLocation();

  const isCollapsed = useSelector(selectSidebarCollapsed);
  const isMobileOpen = useSelector(selectMobileSidebarOpen);

  const renderNavLinks = (isMobile = false) => (
    <div className="space-y-6">
      {NAVIGATION_ITEMS.map((group) => (
        <div key={group.category} className="space-y-1">
          {(!isCollapsed || isMobile) && (
            <h4 className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              {group.category}
            </h4>
          )}

          {group.items.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => {
                  if (isMobile) dispatch(setMobileSidebarOpen(false));
                }}
                className={({ isActive }) =>
                  twMerge(
                    'flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 group select-none',
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                    isCollapsed && !isMobile && 'justify-center px-2'
                  )
                }
                title={isCollapsed && !isMobile ? item.name : undefined}
              >
                <Icon
                  className={twMerge(
                    'w-4 h-4 flex-shrink-0 transition-colors',
                    isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'
                  )}
                />

                {(!isCollapsed || isMobile) && (
                  <span className="flex-1 truncate">{item.name}</span>
                )}

                {(!isCollapsed || isMobile) && item.badge && (
                  <span
                    className={twMerge(
                      'text-[9px] px-1.5 py-0.5 rounded font-semibold tracking-wider uppercase',
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-500'
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={twMerge(
          'hidden lg:flex flex-col border-r border-slate-200/80 bg-white transition-all duration-200 ease-in-out h-screen sticky top-0 z-40',
          isCollapsed ? 'w-20' : 'w-64'
        )}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-100">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 flex-shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            {!isCollapsed && (
              <div className="truncate">
                <span className="font-bold text-slate-900 text-base tracking-tight block leading-tight">
                  Ledgzo AI
                </span>
                <span className="text-[10px] uppercase tracking-wider font-semibold text-indigo-600 block">
                  Voice Calling Platform
                </span>
              </div>
            )}
          </div>

          {/* Collapse Toggle */}
          <button
            type="button"
            onClick={() => dispatch(toggleSidebar())}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors focus:outline-none"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation List */}
        <nav className="flex-1 overflow-y-auto p-4 scrollbar-none">
          {renderNavLinks(false)}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100">
          {!isCollapsed ? (
            <div className="rounded-xl bg-gradient-to-br from-indigo-50 to-slate-50 border border-indigo-100 p-3 text-xs">
              <p className="font-semibold text-slate-800">Voice SaaS v1.0</p>
              <p className="text-slate-500 text-[11px] mt-0.5">
                Phase 2 Frontend Shell
              </p>
            </div>
          ) : (
            <div className="w-8 h-8 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500">
              v1
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      <Drawer
        isOpen={isMobileOpen}
        onClose={() => dispatch(setMobileSidebarOpen(false))}
        title="Vocalis Navigation"
      >
        <div className="py-2">{renderNavLinks(true)}</div>
      </Drawer>
    </>
  );
};

export default Sidebar;
