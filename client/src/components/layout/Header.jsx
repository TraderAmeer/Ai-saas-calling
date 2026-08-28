import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Menu, Search, LogOut, Settings, User as UserIcon, Building2, ChevronDown } from 'lucide-react';
import {
  selectCurrentUser,
  selectCurrentOrganization,
  clearCredentials,
} from '../../app/store/slices/authSlice';
import { setMobileSidebarOpen, setCommandPaletteOpen } from '../../app/store/slices/uiSlice';
import Avatar from '../ui/Avatar';
import RoleBadge from '../common/RoleBadge';
import Badge from '../ui/Badge';
import { formatPlan } from '../../utils/formatters';
import { authApi } from '../../features/auth/api/authApi';
import { queryClient } from '../../lib/queryClient';

export const Header = () => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const user = useSelector(selectCurrentUser);
  const organization = useSelector(selectCurrentOrganization);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Safely ignore backend failure on logout
    } finally {
      dispatch(clearCredentials());
      queryClient.clear();
      navigate('/login');
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200/80 bg-white/95 backdrop-blur px-4 sm:px-6">
      {/* Left: Mobile Sidebar Trigger & Organization Indicator */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => dispatch(setMobileSidebarOpen(true))}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          aria-label="Open mobile menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden sm:flex items-center gap-2.5 pl-1">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200/60 flex items-center justify-center text-indigo-600">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 leading-none">
                {organization?.name || 'My Organization'}
              </span>
              <Badge variant="primary" size="sm">
                {formatPlan(organization?.plan)}
              </Badge>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              org: {organization?.slug || 'workspace'}
            </span>
          </div>
        </div>
      </div>

      {/* Center/Right: Command Palette Trigger & User Profile Dropdown */}
      <div className="flex items-center gap-3">
        {/* Command Palette button */}
        <button
          type="button"
          onClick={() => dispatch(setCommandPaletteOpen(true))}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/80 text-slate-400 hover:text-slate-600 hover:bg-slate-100/80 text-xs transition-colors"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Search or jump to...</span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white rounded border border-slate-200">
            ⌘K
          </kbd>
        </button>

        {/* User profile dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2.5 p-1 rounded-lg hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            aria-expanded={dropdownOpen}
            aria-haspopup="true"
          >
            <Avatar name={user?.name} size="sm" />
            <div className="hidden md:block text-left pr-1">
              <div className="text-xs font-semibold text-slate-900 leading-tight">
                {user?.name || 'User'}
              </div>
              <div className="text-[11px] text-slate-400 leading-none mt-0.5">
                {user?.email}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden md:block" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white p-1.5 shadow-xl border border-slate-200 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="px-3 py-2 border-b border-slate-100 mb-1">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {user?.name}
                </p>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                  {user?.email}
                </p>
                <div className="mt-2">
                  <RoleBadge role={user?.role} />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  navigate('/app/settings');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-colors"
              >
                <Settings className="w-3.5 h-3.5 text-slate-400" />
                Organization Settings
              </button>

              <div className="my-1 border-t border-slate-100" />

              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
