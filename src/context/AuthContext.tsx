import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { UserProfile, UserRole } from '../types';

export const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutos
export const INACTIVITY_LOGOUT_MESSAGE = 'Tu sesión se cerró por inactividad.';

export const AUTHORIZED_ADMIN_EMAIL = 'automatika.com.mx@gmail.com';
export const AUTHORIZED_ADMIN_EMAILS = [
  'automatika.com.mx@gmail.com',
  '01luisenrique@gmail.com',
];

export const isAuthorizedAdminEmail = (email?: string | null): boolean => {
  if (!email) return false;
  return AUTHORIZED_ADMIN_EMAILS.includes(email.trim().toLowerCase());
};

/**
 * Determina el rol asignado según la regla de negocio:
 * - Correos en AUTHORIZED_ADMIN_EMAILS siempre reciben 'admin'.
 * - Si en base de datos ya existe un rol 'admin', se respeta.
 * - Cualquier otro correo nuevo recibe 'vendedor'.
 */
export const getAssignedRoleForEmail = (
  email?: string | null,
  existingDbRole?: string | null
): UserRole => {
  if (isAuthorizedAdminEmail(email)) return 'admin';
  if (existingDbRole === 'admin' || existingDbRole === 'dueño') return 'admin';
  return 'vendedor';
};

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  session: Session | null;
  loading: boolean;
  isConfigured: boolean;
  logoutNotice: string | null;
  clearLogoutNotice: () => void;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  updateRole: (newRole: UserRole) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [logoutNotice, setLogoutNotice] = useState<string | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const isConfigured = isSupabaseConfigured();

  const clearLogoutNotice = useCallback(() => {
    setLogoutNotice(null);
  }, []);

  useEffect(() => {
    if (!isConfigured) {
      // En modo sin llaves de Supabase aún no configuradas, no auto-iniciamos sesión
      // para forzar el flujo de autenticación obligatorio.
      setLoading(false);
      return;
    }

    // Flujo real de Supabase Auth
    const initAuth = async () => {
      try {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          await syncUserProfile(currentSession.user.id, currentSession.user.email ?? '', currentSession.user.user_metadata?.full_name);
        } else {
          setProfile(null);
        }
      } catch (err) {
        console.error('Error al inicializar sesión de Supabase:', err);
      } finally {
        setLoading(false);
      }
    };

    initAuth();

    // Escuchar cambios de estado en tiempo real de Supabase Auth (incluyendo callback de Google OAuth)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);

      if (newSession?.user) {
        await syncUserProfile(
          newSession.user.id,
          newSession.user.email ?? '',
          newSession.user.user_metadata?.full_name || newSession.user.user_metadata?.name
        );
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [isConfigured]);

  /**
   * Resuelve la columna clave en `public.profiles` (`user_id` o `id`) para evitar HTTP 400
   * cuando el esquema remoto de Supabase usa `id` como PK vinculada a auth.users(id).
   */
  const fetchProfileRow = async (
    userId: string
  ): Promise<{ row: any | null; keyColumn: 'user_id' | 'id'; error: any | null }> => {
    const primary = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!primary.error) {
      return { row: primary.data, keyColumn: 'user_id', error: null };
    }

    const msg = String(primary.error.message || '').toLowerCase();
    const code = String(primary.error.code || '');
    const isMissingColumn =
      code === '42703' ||
      code === 'PGRST204' ||
      msg.includes('user_id') ||
      primary.status === 400;

    if (isMissingColumn) {
      const fallback = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      return { row: fallback.data, keyColumn: 'id', error: fallback.error };
    }

    return { row: null, keyColumn: 'user_id', error: primary.error };
  };

  /**
   * Sincroniza y respeta el rol del usuario en PostgreSQL:
   * - Correos autorizados (automatika.com.mx@gmail.com, 01luisenrique@gmail.com) -> 'admin'
   * - Respeta rol 'admin' ya guardado en BD
   * - Cualquier otro usuario nuevo -> 'vendedor'
   */
  const syncUserProfile = async (userId: string, email: string, fullNameFromMeta?: string) => {
    const displayName = fullNameFromMeta || email.split('@')[0];
    const baseRole = getAssignedRoleForEmail(email);

    try {
      const { row: data, keyColumn, error } = await fetchProfileRow(userId);

      if (error) {
        console.warn('Advertencia consultando perfil en Supabase:', error.message);
        setProfile({
          id: userId,
          user_id: userId,
          email,
          full_name: displayName,
          role: baseRole,
          created_at: new Date().toISOString(),
        });
        return;
      }

      if (data) {
        const resolvedRole = getAssignedRoleForEmail(email, data.role);
        const normalizedProfile: UserProfile = {
          id: data.id || userId,
          user_id: data.user_id || data.id || userId,
          email: data.email || email,
          full_name: data.full_name || displayName,
          role: resolvedRole,
          avatar_url: data.avatar_url || '',
          created_at: data.created_at || new Date().toISOString(),
        };

        if (data.role !== resolvedRole && isAuthorizedAdminEmail(email)) {
          await supabase
            .from('profiles')
            .update({ role: resolvedRole })
            .eq(keyColumn, userId);
        }
        setProfile(normalizedProfile);
      } else {
        // Insertar perfil adaptándose a la columna clave existente en el esquema
        const newProfileData: UserProfile = {
          id: userId,
          user_id: userId,
          email,
          full_name: displayName,
          role: baseRole,
          created_at: new Date().toISOString(),
        };

        const payload: Record<string, any> =
          keyColumn === 'id'
            ? { id: userId, email, full_name: displayName, role: baseRole }
            : { id: userId, user_id: userId, email, full_name: displayName, role: baseRole };

        const { error: insertError } = await supabase.from('profiles').upsert(payload);
        if (insertError) {
          console.warn('Advertencia al insertar perfil en Supabase:', insertError.message);
        }
        setProfile(newProfileData);
      }
    } catch (err) {
      console.error('Error sincronizando perfil:', err);
      // Fallback en memoria conservando privilegio admin si corresponde
      setProfile({
        id: userId,
        user_id: userId,
        email,
        full_name: displayName,
        role: baseRole,
        created_at: new Date().toISOString(),
      });
    }
  };

  /**
   * Inicio de sesión con Google OAuth vía Supabase Auth
   */
  const signInWithGoogle = async () => {
    if (!isConfigured) {
      return {
        error: new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.'),
      };
    }

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        return { error: new Error(error.message) };
      }
      setLogoutNotice(null);
      return { error: null };
    } catch (err: any) {
      return { error: err as Error };
    }
  };

  /**
   * Inicio de sesión con Email y Contraseña vía Supabase Auth
   */
  const signIn = async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!isConfigured) {
      return {
        error: new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.'),
      };
    }

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error) {
        return { error: new Error(error.message) };
      }
      setLogoutNotice(null);
      return { error: null };
    } catch (err: any) {
      return { error: err as Error };
    }
  };

  /**
   * Registro con Email y Contraseña vía Supabase Auth
   * La regla de rol se aplica de forma inmutable:
   * Solo 01luisenrique@gmail.com puede ser 'admin', el resto siempre 'vendedor'.
   */
  const signUp = async (email: string, password: string, fullName: string) => {
    const enforcedRole = getAssignedRoleForEmail(email);

    if (!isConfigured) {
      return {
        error: new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.'),
      };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: enforcedRole,
          },
        },
      });

      if (error) {
        return { error: new Error(error.message) };
      }

      if (data.user) {
        try {
          const { keyColumn } = await fetchProfileRow(data.user.id);
          const payload: Record<string, any> =
            keyColumn === 'id'
              ? { id: data.user.id, email, full_name: fullName, role: enforcedRole }
              : { user_id: data.user.id, email, full_name: fullName, role: enforcedRole };
          await supabase.from('profiles').upsert(payload);
        } catch (e) {
          console.warn('El perfil será insertado por el trigger SQL:', e);
        }
      }

      return { error: null };
    } catch (err: any) {
      return { error: err as Error };
    }
  };

  /**
   * Cierre de sesión seguro en Supabase Auth y limpieza de sessionStorage
   */
  const performSignOut = useCallback(
    async (notice: string | null = null) => {
      if (isConfigured) {
        try {
          await supabase.auth.signOut();
        } catch (err) {
          console.warn('Error al cerrar sesión en Supabase:', err);
        }
      }
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.clear();
        } catch (err) {
          console.warn('Error al limpiar sessionStorage:', err);
        }
      }
      setUser(null);
      setSession(null);
      setProfile(null);
      setLogoutNotice(notice);
    },
    [isConfigured]
  );

  const signOut = useCallback(async () => {
    await performSignOut(null);
  }, [performSignOut]);

  const isAuthenticated = Boolean(user || profile);

  // Cierre automático por inactividad (30 minutos sin interacción del usuario)
  useEffect(() => {
    if (!isAuthenticated) return;

    lastActivityRef.current = Date.now();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let isCancelled = false;

    const triggerInactivityLogout = () => {
      if (isCancelled) return;
      isCancelled = true;
      void performSignOut(INACTIVITY_LOGOUT_MESSAGE);
    };

    const scheduleTimer = (delayMs: number) => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        const elapsed = Date.now() - lastActivityRef.current;
        if (elapsed >= INACTIVITY_TIMEOUT_MS) {
          triggerInactivityLogout();
        } else {
          scheduleTimer(INACTIVITY_TIMEOUT_MS - elapsed);
        }
      }, delayMs);
    };

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityRef.current >= INACTIVITY_TIMEOUT_MS) {
        triggerInactivityLogout();
        return;
      }
      lastActivityRef.current = now;
      scheduleTimer(INACTIVITY_TIMEOUT_MS);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - lastActivityRef.current >= INACTIVITY_TIMEOUT_MS) {
          triggerInactivityLogout();
        }
      }
    };

    scheduleTimer(INACTIVITY_TIMEOUT_MS);

    const activityEvents: Array<keyof WindowEventMap> = [
      'mousemove',
      'keydown',
      'click',
      'scroll',
    ];
    activityEvents.forEach((evt) => {
      window.addEventListener(evt, handleActivity, { passive: true });
    });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isCancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, handleActivity);
      });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, performSignOut]);

  /**
   * Actualización de rol protegida:
   * Restringe el ascenso a 'admin' a los correos autorizados.
   */
  const updateRole = async (newRole: UserRole) => {
    if (!profile) return;

    if (newRole === 'admin' && !isAuthorizedAdminEmail(profile.email)) {
      throw new Error(
        `Acceso denegado: El rol Administrador está restringido a ${AUTHORIZED_ADMIN_EMAILS.join(', ')}. Tu cuenta permanece como Vendedor.`
      );
    }

    setProfile({ ...profile, role: newRole });

    if (isConfigured && user) {
      try {
        const { keyColumn } = await fetchProfileRow(user.id);
        await supabase
          .from('profiles')
          .update({ role: newRole })
          .eq(keyColumn, user.id);
      } catch (err) {
        console.error('Error actualizando rol en Supabase:', err);
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        session,
        loading,
        isConfigured,
        logoutNotice,
        clearLogoutNotice,
        signIn,
        signInWithGoogle,
        signUp,
        signOut,
        updateRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  }
  return context;
};
