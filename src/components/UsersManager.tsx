import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  buildWhatsAppAccessMessage,
  generateSecurePassword,
  ManagedUser,
  ManagedUserRole,
  userManagementService,
} from '../services/userManagementService';

interface UsersManagerProps {
  onShowNotification: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

const formatLastAccess = (isoDate: string | null): string => {
  if (!isoDate) return 'Sin acceso aún';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getInitials = (name: string, email: string): string => {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
};

export const UsersManager: React.FC<UsersManagerProps> = ({ onShowNotification }) => {
  const { user: currentAuthUser, profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const currentUserId = currentAuthUser?.id || profile?.user_id || profile?.id || '';

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  // Modal "+ Nuevo Usuario"
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [showCreatePassword, setShowCreatePassword] = useState(true);
  const [copiedCreatePwd, setCopiedCreatePwd] = useState(false);
  const [copiedAccessMsg, setCopiedAccessMsg] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    role: 'vendedor' as ManagedUserRole,
    password: '',
  });
  const [createdSummary, setCreatedSummary] = useState<{
    user: ManagedUser;
    password: string;
    whatsappMessage: string;
  } | null>(null);

  // Modal "Cambiar contraseña"
  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(true);
  const [copiedResetPwd, setCopiedResetPwd] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const loadUsers = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);
    try {
      const list = await userManagementService.listUsers();
      setUsers(list);
    } catch (err: any) {
      setLoadError(err?.message || 'No se pudo cargar la lista de usuarios.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadUsers();
    }
  }, [isAdmin]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, search]);

  const stats = useMemo(() => {
    const total = users.length;
    const suspended = users.filter((u) => u.is_banned).length;
    return { total, active: total - suspended, suspended };
  }, [users]);

  const copyToClipboard = async (text: string, onSuccess: () => void, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
      onShowNotification(`${label} copiado al portapapeles.`, 'info');
    } catch {
      onShowNotification(`No se pudo copiar ${label.toLowerCase()}.`, 'warning');
    }
  };

  const openCreateModal = () => {
    setForm({
      full_name: '',
      email: '',
      role: 'vendedor',
      password: generateSecurePassword(12),
    });
    setCreateError(null);
    setCreatedSummary(null);
    setShowCreatePassword(true);
    setCopiedCreatePwd(false);
    setCopiedAccessMsg(false);
    setIsCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (!form.full_name.trim()) {
      setCreateError('Ingresa el nombre completo.');
      return;
    }
    if (!form.email.trim()) {
      setCreateError('Ingresa un correo electrónico válido.');
      return;
    }
    if (form.password.length < 6) {
      setCreateError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setCreating(true);
    try {
      const created = await userManagementService.createUser({
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        role: form.role,
      });

      const whatsappMessage = buildWhatsAppAccessMessage({
        fullName: created.full_name,
        email: created.email,
        password: form.password,
        role: created.role,
      });

      setCreatedSummary({ user: created, password: form.password, whatsappMessage });
      setUsers((prev) => [created, ...prev.filter((u) => u.id !== created.id)]);
      onShowNotification(`Usuario ${created.full_name} creado correctamente.`, 'success');
    } catch (err: any) {
      setCreateError(err?.message || 'Error al crear el usuario.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (target: ManagedUser) => {
    if (target.id === currentUserId && !target.is_banned) {
      onShowNotification('No puedes suspender tu propia cuenta de administrador.', 'warning');
      return;
    }

    const nextBan = !target.is_banned;
    setTogglingUserId(target.id);
    try {
      await userManagementService.toggleUserStatus(target.id, nextBan);
      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, is_banned: nextBan } : u))
      );
      onShowNotification(
        nextBan
          ? `${target.full_name} fue suspendido (su historial de cotizaciones permanece intacto).`
          : `${target.full_name} fue reactivado exitosamente.`,
        nextBan ? 'warning' : 'success'
      );
    } catch (err: any) {
      onShowNotification(err?.message || 'No se pudo actualizar el estado del usuario.', 'error');
    } finally {
      setTogglingUserId(null);
    }
  };

  const openResetModal = (target: ManagedUser) => {
    setResetTarget(target);
    setNewPassword(generateSecurePassword(12));
    setShowResetPassword(true);
    setCopiedResetPwd(false);
    setResetError(null);
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);

    if (newPassword.length < 6) {
      setResetError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setResetting(true);
    try {
      await userManagementService.resetUserPassword(resetTarget.id, newPassword);
      onShowNotification(
        `Contraseña de ${resetTarget.full_name} actualizada correctamente.`,
        'success'
      );
      setResetTarget(null);
      setNewPassword('');
    } catch (err: any) {
      setResetError(err?.message || 'Error al cambiar la contraseña.');
    } finally {
      setResetting(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-amber-200 p-8 text-center flex flex-col items-center gap-2">
        <ShieldCheck className="w-8 h-8 text-amber-600" />
        <h3 className="text-base font-bold text-slate-900">Acceso restringido</h3>
        <p className="text-xs text-slate-500">
          Solo los usuarios con rol Administrador pueden gestionar cuentas de vendedores.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Summary */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-[#E4EAE5] flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#E8F5E9] text-[#0F5132] flex items-center justify-center shadow-xs shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#0F5132] font-heading tracking-tight">
                Gestión de Usuarios y Vendedores
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Alta inmediata de cuentas, cambio de contraseñas y suspensión sin perder historial de cotizaciones
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadUsers(true)}
              disabled={refreshing || loading}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Actualizar</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ Nuevo Usuario</span>
            </button>
          </div>
        </div>

        {/* Search + Stats */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, correo o rol..."
              className="w-full pl-10 pr-4 py-2 bg-[#F8FAF8] border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#166534]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700">
              Total: {stats.total}
            </span>
            <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              Activos: {stats.active}
            </span>
            <span className="px-3 py-1.5 rounded-full bg-red-50 text-red-700 border border-red-200">
              Suspendidos: {stats.suspended}
            </span>
          </div>
        </div>
      </div>

      {/* Error State */}
      {loadError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p>{loadError}</p>
            <p className="text-[11px] font-normal text-red-600 mt-0.5">
              Asegúrate de haber desplegado la función: <code className="font-mono font-bold">supabase functions deploy manage-users</code>
            </p>
          </div>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-[#E4EAE5] shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs font-medium">
            <Loader2 className="w-6 h-6 animate-spin text-[#166534]" />
            <span>Cargando usuarios...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-14 text-center text-slate-500 text-xs font-medium">
            No se encontraron usuarios que coincidan con la búsqueda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAF8] border-b border-[#E4EAE5] text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  <th className="py-3 px-4">Nombre</th>
                  <th className="py-3 px-4">Correo</th>
                  <th className="py-3 px-3">Rol</th>
                  <th className="py-3 px-3">Estado</th>
                  <th className="py-3 px-4">Último acceso</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUserId;
                  const isToggling = togglingUserId === u.id;
                  return (
                    <tr
                      key={u.id}
                      className={`hover:bg-[#F8FAF8]/70 transition-colors ${
                        u.is_banned ? 'bg-red-50/25' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 ${
                              u.role === 'admin'
                                ? 'bg-[#0F5132] text-white'
                                : 'bg-[#EFF5F0] text-[#0F5132]'
                            }`}
                          >
                            {getInitials(u.full_name, u.email)}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 flex items-center gap-1.5">
                              <span className="truncate">{u.full_name}</span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                                  Tú
                                </span>
                              )}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono text-slate-600">{u.email}</td>

                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            u.role === 'admin'
                              ? 'bg-emerald-50 text-[#0F5132] border-emerald-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}
                        >
                          {u.role === 'admin' && <ShieldCheck className="w-3 h-3" />}
                          <span>{u.role === 'admin' ? 'Admin' : 'Vendedor'}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            u.is_banned
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.is_banned ? 'bg-red-500' : 'bg-emerald-500'
                            }`}
                          />
                          <span>{u.is_banned ? 'Suspendido' : 'Activo'}</span>
                        </span>
                      </td>

                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {formatLastAccess(u.last_sign_in_at)}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openResetModal(u)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            title="Cambiar contraseña"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-[#166534]" />
                            <span>Contraseña</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(u)}
                            disabled={isToggling || (isSelf && !u.is_banned)}
                            title={
                              isSelf && !u.is_banned
                                ? 'No puedes suspender tu propia cuenta'
                                : u.is_banned
                                ? 'Reactivar acceso'
                                : 'Suspender acceso sin borrar historial'
                            }
                            className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              u.is_banned
                                ? 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                                : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-700'
                            }`}
                          >
                            {isToggling ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : u.is_banned ? (
                              <UserCheck className="w-3.5 h-3.5" />
                            ) : (
                              <Ban className="w-3.5 h-3.5" />
                            )}
                            <span>{u.is_banned ? 'Reactivar' : 'Suspender'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: + Nuevo Usuario */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white w-[95vw] sm:w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl border border-slate-100">
            <div className="px-6 py-4 bg-[#F8FAF8] border-b border-[#E4EAE5] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E8F5E9] text-[#166534] flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F5132] font-heading">
                    {createdSummary ? 'Accesos listos para compartir' : 'Nuevo Usuario'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {createdSummary
                      ? 'La cuenta ya está confirmada y lista para iniciar sesión'
                      : 'Acceso inmediato sin confirmación de correo'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !creating && setIsCreateOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createdSummary ? (
              <div className="p-6 flex flex-col gap-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#0F5132] flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#166534] shrink-0" />
                  <div>
                    <p className="font-bold">Usuario creado exitosamente</p>
                    <p className="text-[11px] opacity-90">
                      {createdSummary.user.full_name} · {createdSummary.user.email}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1.5">
                    Resumen para enviar por WhatsApp
                  </label>
                  <pre className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap font-sans leading-relaxed">
                    {createdSummary.whatsappMessage}
                  </pre>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        createdSummary.whatsappMessage,
                        () => setCopiedAccessMsg(true),
                        'Resumen de accesos'
                      )
                    }
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedAccessMsg ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>{copiedAccessMsg ? 'Copiado' : 'Copiar accesos'}</span>
                  </button>

                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      createdSummary.whatsappMessage
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-bold inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Abrir WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="px-4 py-2 rounded-xl bg-[#0F5132] hover:bg-[#14532D] text-white font-bold cursor-pointer"
                  >
                    Listo
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateSubmit} className="p-6 flex flex-col gap-4 text-xs">
                {createError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{createError}</span>
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">
                    Nombre completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                    placeholder="Ej. Mariana Soto"
                    className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-[#166534] outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-600 uppercase">
                      Correo electrónico *
                    </label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                      placeholder="vendedor@grupochimal.com.mx"
                      className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-[#166534] outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-600 uppercase">
                      Rol *
                    </label>
                    <select
                      value={form.role}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, role: e.target.value as ManagedUserRole }))
                      }
                      className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:border-[#166534] outline-none"
                    >
                      <option value="vendedor">Vendedor</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">
                    Contraseña temporal *
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showCreatePassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={form.password}
                        onChange={(e) => {
                          setForm((f) => ({ ...f, password: e.target.value }));
                          setCopiedCreatePwd(false);
                        }}
                        className="w-full pl-3.5 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm text-slate-900 focus:bg-white focus:border-[#166534] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCreatePassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                      >
                        {showCreatePassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setForm((f) => ({ ...f, password: generateSecurePassword(12) }));
                        setCopiedCreatePwd(false);
                      }}
                      className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      title="Generar contraseña segura"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#166534]" />
                      <span>Generar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void copyToClipboard(
                          form.password,
                          () => setCopiedCreatePwd(true),
                          'Contraseña'
                        )
                      }
                      className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shrink-0"
                      title="Copiar contraseña"
                    >
                      {copiedCreatePwd ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => setIsCreateOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-5 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {creating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                    <span>{creating ? 'Creando...' : 'Crear usuario'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Cambiar contraseña */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white w-[95vw] sm:w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl border border-slate-100">
            <div className="px-6 py-4 bg-[#F8FAF8] border-b border-[#E4EAE5] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E8F5E9] text-[#166534] flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F5132] font-heading">
                    Cambiar contraseña
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate max-w-[260px]">
                    {resetTarget.full_name} · {resetTarget.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !resetting && setResetTarget(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetSubmit} className="p-6 flex flex-col gap-4 text-xs">
              {resetError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{resetError}</span>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold text-slate-600 uppercase">
                  Nueva contraseña temporal *
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        setCopiedResetPwd(false);
                      }}
                      className="w-full pl-3.5 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm text-slate-900 focus:bg-white focus:border-[#166534] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                    >
                      {showResetPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPassword(generateSecurePassword(12));
                      setCopiedResetPwd(false);
                    }}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    title="Generar contraseña segura"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#166534]" />
                    <span>Generar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        newPassword,
                        () => setCopiedResetPwd(true),
                        'Contraseña'
                      )
                    }
                    className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shrink-0"
                    title="Copiar contraseña"
                  >
                    {copiedResetPwd ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={resetting}
                  className="px-5 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {resetting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  <span>{resetting ? 'Guardando...' : 'Actualizar contraseña'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
