export type ManagedUserRole = 'admin' | 'vendedor';

export interface ManagedUser {
  id: string;
  email: string;
  full_name: string;
  role: ManagedUserRole;
  is_banned: boolean;
  last_sign_in_at: string | null;
  created_at: string;
}

export interface CreateManagedUserPayload {
  full_name: string;
  email: string;
  password: string;
  role: ManagedUserRole;
}

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnpqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%&*-_+';
const ALL_CHARS = `${UPPER}${LOWER}${DIGITS}${SYMBOLS}`;

function getRandomInt(max: number): number {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

/**
 * Genera una contraseña aleatoria segura evitando caracteres ambiguos (0/O, 1/l/I).
 */
export function generateSecurePassword(length = 12): string {
  const safeLength = Math.max(8, Math.min(32, Math.floor(length)));
  const chars = [
    UPPER[getRandomInt(UPPER.length)],
    LOWER[getRandomInt(LOWER.length)],
    DIGITS[getRandomInt(DIGITS.length)],
    SYMBOLS[getRandomInt(SYMBOLS.length)],
  ];
  while (chars.length < safeLength) {
    chars.push(ALL_CHARS[getRandomInt(ALL_CHARS.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = getRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

/**
 * Redacta un mensaje listo para copiar o enviar por WhatsApp con los accesos del nuevo usuario.
 */
export function buildWhatsAppAccessMessage(params: {
  fullName: string;
  email: string;
  password: string;
  role: ManagedUserRole;
  appUrl?: string;
}): string {
  const roleLabel = params.role === 'admin' ? 'Administrador' : 'Vendedor';
  const url = params.appUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  const lines = [
    `Hola ${params.fullName}, ya tienes acceso al *Cotizador Grupo Chimal Editores*.`,
    '',
    url ? `*Acceso:* ${url}` : '',
    `*Usuario / Correo:* ${params.email}`,
    `*Contraseña temporal:* ${params.password}`,
    `*Rol:* ${roleLabel}`,
    '',
    'Por seguridad, te recomendamos cambiar tu contraseña si lo consideras necesario y cerrar sesión al terminar.',
  ].filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''));
  return lines.join('\n').trim();
}

export function resolveManageUsersErrorMessage(data: any, error: any): string | null {
  if (data?.error) return String(data.error);
  if (!error) return null;

  const rawMsg = typeof error?.message === 'string' ? error.message : '';
  if (/failed to fetch|network|fetch failed/i.test(rawMsg)) {
    return 'No se pudo conectar con la Edge Function manage-users. Verifica tu conexión a internet.';
  }
  if (/non-2xx|404|not found/i.test(rawMsg)) {
    return 'No se pudo completar la operación en manage-users. Verifica que la Edge Function esté desplegada en Supabase.';
  }
  return rawMsg || 'Error ejecutando la gestión de usuarios.';
}

async function invokeManageUsers<T>(
  action: 'list' | 'create' | 'toggle_status' | 'reset_password',
  payload?: Record<string, unknown>
): Promise<T> {
  const { isSupabaseConfigured, supabase } = await import('../lib/supabase');
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase no está configurado. Conecta tu proyecto para gestionar usuarios.');
  }

  const { data, error } = await supabase.functions.invoke('manage-users', {
    body: { action, payload: payload || {} },
  });

  if (error?.context && typeof error.context.clone === 'function') {
    try {
      const body = await error.context.clone().json();
      if (body?.error) {
        throw new Error(String(body.error));
      }
    } catch (innerErr: any) {
      if (innerErr instanceof Error && innerErr.message && innerErr.name === 'Error') {
        throw innerErr;
      }
    }
  }

  const resolvedError = resolveManageUsersErrorMessage(data, error);
  if (resolvedError) {
    throw new Error(resolvedError);
  }

  return data as T;
}

export const userManagementService = {
  async listUsers(): Promise<ManagedUser[]> {
    const res = await invokeManageUsers<{ users: ManagedUser[] }>('list');
    return Array.isArray(res?.users) ? res.users : [];
  },

  async createUser(payload: CreateManagedUserPayload): Promise<ManagedUser> {
    const res = await invokeManageUsers<{ user: ManagedUser }>('create', { ...payload });
    if (!res?.user) {
      throw new Error('El servidor no devolvió el usuario creado.');
    }
    return res.user;
  },

  async toggleUserStatus(userId: string, ban: boolean): Promise<{ ok: boolean; is_banned: boolean }> {
    const res = await invokeManageUsers<{ ok: boolean; is_banned: boolean }>('toggle_status', {
      user_id: userId,
      ban,
    });
    return { ok: Boolean(res?.ok), is_banned: Boolean(res?.is_banned) };
  },

  async resetUserPassword(userId: string, newPassword: string): Promise<{ ok: boolean }> {
    const res = await invokeManageUsers<{ ok: boolean }>('reset_password', {
      user_id: userId,
      new_password: newPassword,
    });
    return { ok: Boolean(res?.ok) };
  },
};
