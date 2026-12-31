import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured, subscribeToTablesStatus } from '../lib/supabase';
import { Quote } from '../types';
import { 
  Search, 
  Bell, 
  CheckCircle2, 
  AlertCircle, 
  AlertTriangle,
  WifiOff,
  User as UserIcon, 
  ShieldCheck, 
  Briefcase,
  LogOut,
  Menu,
  Settings,
  X,
  FileText
} from 'lucide-react';

interface HeaderProps {
  onOpenAuth: () => void;
  onOpenSettings?: () => void;
  onOpenMobileMenu?: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onQuickQuote: () => void;
  pendingQuotes?: Quote[];
  hasConnectionError?: boolean;
  onSelectQuote?: (quote: Quote) => void;
  onRefreshPendingQuotes?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenAuth,
  onOpenSettings,
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
  pendingQuotes = [],
  hasConnectionError = false,
  onSelectQuote,
  onRefreshPendingQuotes,
}) => {
  const { profile, signOut, updateRole } = useAuth();
  const configured = isSupabaseConfigured();
  const [tablesReady, setTablesReady] = useState<boolean | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const alertsRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isDisconnected = !isOnline || hasConnectionError;
  const pendingCount = pendingQuotes.length;

  const handleMouseEnterMenu = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setMenuOpen(true);
  };

  const handleMouseLeaveMenu = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }
    closeTimeoutRef.current = setTimeout(() => {
      setMenuOpen(false);
    }, 280);
  };

  useEffect(() => {
    const unsubscribe = subscribeToTablesStatus((ready) => {
      setTablesReady(ready);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
      if (alertsRef.current && !alertsRef.current.contains(event.target as Node)) {
        setAlertsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 lg:left-72 h-16 bg-white/90 backdrop-blur-md border-b border-[#E4EAE5] z-40 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 transition-all">
      {/* Left: Hamburger (< lg) + Search */}
      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-md">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Abrir menú"
            className="lg:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        {/* Mobile search toggle (< sm) */}
        <button
          type="button"
          onClick={() => setMobileSearchOpen((v) => !v)}
          aria-label="Buscar"
          className="sm:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
        >
          {mobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
        </button>

        {/* Full search bar (sm+) */}
        <div className="hidden sm:block relative w-full min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar OP, cotización, cliente o RFC..."
            className="w-full pl-10 pr-8 py-2 bg-[#F8FAF8] border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#D9531E] focus:bg-white transition-all shadow-inner"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              title="Limpiar búsqueda"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Expandable Mobile Search Overlay (< sm) */}
      {mobileSearchOpen && (
        <div className="sm:hidden absolute left-0 right-0 top-16 bg-white border-b border-[#E4EAE5] px-3 py-2.5 shadow-md z-50">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar cotización, cliente o RFC..."
              className="w-full pl-9 pr-9 py-2.5 bg-[#F8FAF8] border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#D9531E] focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Right Actions & Status */}
      <div className="flex items-center gap-2 sm:gap-4">
        {/* System Connection Status Indicator (static) */}
        <div
          className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border select-none ${
            isDisconnected
              ? 'bg-red-50 text-red-700 border-red-200'
              : !configured
              ? 'bg-amber-50 text-amber-800 border-amber-200'
              : tablesReady === false
              ? 'bg-amber-50 text-amber-900 border-amber-300'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
          title={
            isDisconnected
              ? 'Sin conexión a internet o al servidor'
              : tablesReady === false
              ? 'Sincronización de base de datos pendiente'
              : 'Sistema operando con normalidad'
          }
        >
          {isDisconnected ? (
            <WifiOff className="w-3.5 h-3.5 text-red-600" />
          ) : !configured ? (
            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
          ) : tablesReady === false ? (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          )}
          <span>
            {isDisconnected
              ? 'Sin conexión'
              : !configured
              ? 'Sin configurar'
              : tablesReady === false
              ? 'Tablas pendientes'
              : 'Sistema en línea'}
          </span>
        </div>

        {/* Notifications Bell Popover (Real Pending Quotes) */}
        <div className="relative" ref={alertsRef}>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setAlertsOpen((prev) => {
                const next = !prev;
                if (next && onRefreshPendingQuotes) {
                  onRefreshPendingQuotes();
                }
                return next;
              });
            }}
            className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            title={
              pendingCount > 0
                ? `${pendingCount} cotización(es) por cerrar`
                : 'Sin pendientes por cerrar'
            }
            aria-label="Notificaciones"
          >
            <Bell className="w-5 h-5" />
            {pendingCount > 0 && (
              <>
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-xs">
                  {pendingCount > 99 ? '99+' : pendingCount}
                </span>
              </>
            )}
          </button>

          {alertsOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-[#DEE4DF] rounded-2xl shadow-xl overflow-hidden z-50 animate-in fade-in duration-150">
              <div className="px-4 py-3 bg-[#F8FAF8] border-b border-[#E4EAE5] flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  Cotizaciones por cerrar
                </span>
                {pendingCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                    {pendingCount} pendiente{pendingCount === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              {pendingCount === 0 ? (
                <div className="px-4 py-6 text-center flex flex-col items-center gap-1.5">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                  <p className="text-xs font-semibold text-slate-700">
                    Sin pendientes por cerrar
                  </p>
                  <p className="text-[11px] text-slate-400">
                    No hay cotizaciones en estado enviada o negociación.
                  </p>
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {pendingQuotes.map((quote) => (
                    <button
                      key={quote.id}
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        onSelectQuote?.(quote);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-[#F8FAF8] transition-colors flex items-start gap-2.5 cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#EFF5F0] text-[#0F5132] flex items-center justify-center shrink-0 mt-0.5">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {quote.quote_number}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                              quote.status === 'negociacion'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {quote.status === 'negociacion' ? 'Negociación' : 'Enviada'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 truncate mt-0.5">
                          {quote.project_title || quote.client?.business_name || 'Sin título'}
                        </p>
                        <p className="text-[11px] font-mono font-bold text-[#0F5132] mt-0.5">
                          ${Number(quote.total || 0).toLocaleString('es-MX', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{' '}
                          MXN
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="h-6 w-px bg-slate-200 hidden sm:block"></div>

        {/* User Profile & Role Info */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden md:flex flex-col text-right">
            <span className="text-xs sm:text-sm font-bold text-slate-800 leading-tight">
              {profile?.full_name || 'Ing. Carlos Mendez'}
            </span>
            <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1 font-semibold text-[#0F5132]">
                {profile?.role === 'admin' ? (
                  <>
                    <ShieldCheck className="w-3 h-3 text-[#198754]" /> Admin
                  </>
                ) : (
                  <>
                    <Briefcase className="w-3 h-3 text-blue-600" /> Vendedor
                  </>
                )}
              </span>
              <span>• Preprensa</span>
            </div>
          </div>

          {/* Botón de Usuario Verde Pequeño: "Opciones de cuenta" */}
          <div
            className="relative"
            ref={dropdownRef}
            onMouseEnter={handleMouseEnterMenu}
            onMouseLeave={handleMouseLeaveMenu}
          >
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="w-9 h-9 rounded-xl bg-[#0F5132] text-white flex items-center justify-center hover:bg-[#107C41] transition-colors shadow-sm cursor-pointer"
              title="Opciones de cuenta"
              aria-label="Opciones de cuenta"
            >
              <UserIcon className="w-4 h-4" />
            </button>

            {/* Menú Desplegable "Opciones de cuenta" con puente continuo de hover */}
            {menuOpen && (
              <div className="absolute right-0 top-full pt-2 z-50">
                <div className="w-60 bg-white border border-[#DEE4DF] rounded-2xl shadow-xl p-2 animate-in fade-in duration-150">
                  <div className="px-3 py-2.5 border-b border-slate-100 mb-1">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {profile?.full_name || 'Usuario'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{profile?.email}</p>
                    <span className="inline-block mt-1.5 px-2 py-0.5 rounded text-[10px] font-bold bg-[#D1E7DD] text-[#0F5132]">
                      Rol actual: {profile?.role?.toUpperCase() || 'ADMIN'}
                    </span>
                  </div>

                  {/* Botón de Ajustes integrado dentro de Opciones de cuenta */}
                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenSettings();
                      }}
                      className="w-full text-left px-3 py-2.5 text-xs font-bold text-[#0F5132] bg-[#EFF5F0]/70 hover:bg-[#D1E7DD]/70 rounded-xl flex items-center justify-between transition-colors mb-1 cursor-pointer"
                    >
                      <span>Ajustes</span>
                      <Settings className="w-4 h-4 text-[#198754]" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAuth();
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 rounded-lg flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span>Perfil y cuenta</span>
                    <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  {/* Toggle Role */}
                  <button
                    type="button"
                    onClick={() => {
                      updateRole(profile?.role === 'admin' ? 'seller' : 'admin');
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 rounded-lg flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span>Alternar a {profile?.role === 'admin' ? 'Vendedor' : 'Admin'}</span>
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      signOut();
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-red-600 hover:bg-red-50 rounded-lg flex items-center justify-between transition-colors mt-1 border-t border-slate-100 cursor-pointer"
                  >
                    <span>Cerrar sesión</span>
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
