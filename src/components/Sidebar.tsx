import React from 'react';
import logoChimal from '../assets/logo-chimal.jpg';
import { 
  LayoutDashboard, 
  Calculator, 
  LayoutGrid,
  Users, 
  CheckSquare, 
  CheckCircle,
  PlusCircle,
  X
} from 'lucide-react';

export type NavTab = 'resumen' | 'cotizar' | 'imposicion' | 'clientes' | 'gestion' | 'ajustes';

interface SidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onQuickQuote: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  onQuickQuote,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const navItems = [
    { id: 'resumen' as NavTab, label: 'Resumen', icon: LayoutDashboard },
    { id: 'cotizar' as NavTab, label: 'Cotizar', icon: Calculator },
    { id: 'imposicion' as NavTab, label: 'Imposición', icon: LayoutGrid },
    { id: 'clientes' as NavTab, label: 'Clientes', icon: Users },
    { id: 'gestion' as NavTab, label: 'Gestión', icon: CheckSquare },
  ];

  const renderSidebarBody = (isDrawer: boolean) => (
    <>
      <div className="flex flex-col gap-6">
        {/* Brand Header */}
        <div className="px-4 flex items-center gap-2">
          <div className="flex-1 bg-white rounded-2xl p-2.5 border border-[#DEE4DF] shadow-xs flex items-center justify-center overflow-hidden hover:border-[#198754]/40 transition-colors">
            <img
              src={logoChimal}
              alt="Grupo Chimal Editores · Soluciones de Impresión"
              className="w-full h-auto max-h-12 object-contain"
            />
          </div>
          {isDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar menú"
              className="p-2 rounded-xl bg-white border border-[#DEE4DF] text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Operational Plant Context */}
        <div className="px-4">
          <div className="p-3 bg-white rounded-xl border border-[#DEE4DF] flex items-center justify-between shadow-[0_1px_6px_rgba(0,0,0,0.03)]">
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                GRUPO CHIMAL
              </span>
              <span className="text-xs font-bold text-slate-800">
                Planta Toluca, Edo. Méx.
              </span>
            </div>
            <span className="h-2.5 w-2.5 rounded-full bg-[#198754] animate-pulse" title="Planta en línea"></span>
          </div>
        </div>

        {/* Primary Action Button: Nueva Cotización Rápida */}
        <div className="px-4">
          <button
            onClick={() => {
              onQuickQuote();
              onCloseMobile?.();
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#D9531E] hover:bg-[#C84B15] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Nueva Cotización</span>
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex flex-col gap-1.5 px-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onTabChange(item.id);
                  onCloseMobile?.();
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0F5132] text-white shadow-sm'
                    : 'text-[#3E4941] hover:bg-[#E4EAE5] hover:text-slate-900'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                <span className="tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Info */}
      <div className="px-4 flex flex-col gap-3">
        <div className="flex items-center justify-between px-2 text-slate-500 text-[11px]">
          <span>v2.6.4 Enterprise</span>
          <span className="flex items-center gap-1 text-[#198754] font-semibold">
            <CheckCircle className="w-3 h-3" /> Conectado
          </span>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-72 bg-[#EFF5F0] border-r border-[#DEE4DF] z-50 flex-col justify-between py-6">
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-[#EFF5F0] border-r border-[#DEE4DF] flex flex-col justify-between py-6 shadow-2xl overflow-y-auto animate-in slide-in-from-left duration-200">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
