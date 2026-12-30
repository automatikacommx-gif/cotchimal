import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Lectura exclusiva de variables de entorno de Vite (definidas en .env o build-time args en Docker/Easypanel)
const envSupabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const envSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const activeSupabaseUrl = envSupabaseUrl.trim();
export const activeSupabaseAnonKey = envSupabaseAnonKey.trim();

export const isSupabaseConfigured = (): boolean => {
  return (
    Boolean(activeSupabaseUrl) &&
    Boolean(activeSupabaseAnonKey) &&
    !activeSupabaseUrl.includes('your-project') &&
    !activeSupabaseUrl.includes('placeholder') &&
    activeSupabaseUrl.startsWith('https://')
  );
};

/**
 * Detecta si el error de Supabase se debe a que las tablas aún no han sido
 * creadas en la base de datos PostgreSQL (PGRST205 / 42P01 / schema cache).
 */
export const isTableMissingError = (error: any): boolean => {
  if (!error) return false;
  const code = String(error.code || '');
  const message = typeof error.message === 'string' ? error.message : '';
  const details = typeof error.details === 'string' ? error.details : '';
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    message.includes('Could not find the table') ||
    message.includes('schema cache') ||
    (message.includes('relation') && message.includes('does not exist')) ||
    details.includes('Could not find the table')
  );
};

type TablesStatusListener = (isReady: boolean) => void;
const tableStatusListeners: TablesStatusListener[] = [];
let supabaseTablesReady: boolean | null = null;

export const getSupabaseTablesStatus = (): boolean | null => supabaseTablesReady;

export const setSupabaseTablesStatus = (isReady: boolean) => {
  if (supabaseTablesReady !== isReady) {
    supabaseTablesReady = isReady;
    tableStatusListeners.forEach((fn) => fn(isReady));
  }
};

export const subscribeToTablesStatus = (listener: TablesStatusListener) => {
  tableStatusListeners.push(listener);
  if (supabaseTablesReady !== null) {
    listener(supabaseTablesReady);
  }
  return () => {
    const idx = tableStatusListeners.indexOf(listener);
    if (idx !== -1) tableStatusListeners.splice(idx, 1);
  };
};

// Cliente Singleton de Supabase
let supabaseInstance: SupabaseClient | null = null;

export const getSupabaseClient = (): SupabaseClient => {
  if (supabaseInstance) {
    return supabaseInstance;
  }

  const url = activeSupabaseUrl || 'https://placeholder.supabase.co';
  const key = activeSupabaseAnonKey || 'placeholder-anon-key';

  supabaseInstance = createClient(url, key, {
    auth: {
      storage: typeof window !== 'undefined' ? window.sessionStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return supabaseInstance;
};

export const supabase = getSupabaseClient();
