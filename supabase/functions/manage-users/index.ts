// Supabase Edge Function: manage-users
// Permite únicamente a usuarios con rol Administrador listar, crear,
// suspender/reactivar y restablecer la contraseña de usuarios mediante
// la API Admin de Supabase Auth (usando SUPABASE_SERVICE_ROLE_KEY en servidor).

import { createClient, type User } from 'https://esm.sh/@supabase/supabase-js@2';

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const AUTHORIZED_ADMIN_EMAILS = new Set([
  'automatika.com.mx@gmail.com',
  '01luisenrique@gmail.com',
]);

const BAN_DURATION_FOREVER = '876000h'; // ~100 años

type ManageAction = 'list' | 'create' | 'toggle_status' | 'reset_password';

interface ManageRequestBody {
  action?: ManageAction;
  payload?: Record<string, unknown>;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function isAuthorizedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return AUTHORIZED_ADMIN_EMAILS.has(email.trim().toLowerCase());
}

function normalizeRole(raw?: unknown): 'admin' | 'vendedor' {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'admin' || val === 'dueño') return 'admin';
  return 'vendedor';
}

function isUserBanned(user: User): boolean {
  const bannedUntil = (user as { banned_until?: string | null }).banned_until;
  if (!bannedUntil) return false;
  const ts = new Date(bannedUntil).getTime();
  return Number.isFinite(ts) && ts > Date.now();
}

async function fetchProfileRole(
  supabaseAdmin: ReturnType<typeof createClient>,
  userId: string
): Promise<string | null> {
  const primary = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle();

  if (!primary.error) {
    return primary.data?.role ? String(primary.data.role) : null;
  }

  const fallback = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();

  if (!fallback.error) {
    return fallback.data?.role ? String(fallback.data.role) : null;
  }

  return null;
}

async function verifyCallerIsAdmin(
  supabaseAdmin: ReturnType<typeof createClient>,
  caller: User
): Promise<boolean> {
  if (isAuthorizedAdminEmail(caller.email)) {
    return true;
  }

  const appMetaRole = String(caller.app_metadata?.role ?? '').trim().toLowerCase();
  if (appMetaRole === 'admin' || appMetaRole === 'dueño') {
    return true;
  }

  const dbRole = await fetchProfileRole(supabaseAdmin, caller.id);
  if (dbRole) {
    const normalized = dbRole.trim().toLowerCase();
    return normalized === 'admin' || normalized === 'dueño';
  }

  return false;
}

async function upsertProfileRow(
  supabaseAdmin: ReturnType<typeof createClient>,
  params: { id: string; email: string; full_name: string; role: 'admin' | 'vendedor' }
): Promise<void> {
  const primary = await supabaseAdmin.from('profiles').upsert({
    id: params.id,
    user_id: params.id,
    email: params.email,
    full_name: params.full_name,
    role: params.role,
  });

  if (!primary.error) return;

  const fallback = await supabaseAdmin.from('profiles').upsert({
    id: params.id,
    email: params.email,
    full_name: params.full_name,
    role: params.role,
  });

  if (fallback.error) {
    console.warn('Advertencia actualizando public.profiles:', fallback.error.message);
  }
}

function serializeUser(
  authUser: User,
  profileMap: Map<string, { full_name?: string; role?: string }>
) {
  const profileRow = profileMap.get(authUser.id);
  const email = authUser.email || '';
  const metaName =
    typeof authUser.user_metadata?.full_name === 'string' && authUser.user_metadata.full_name.trim()
      ? authUser.user_metadata.full_name.trim()
      : typeof authUser.user_metadata?.name === 'string' && authUser.user_metadata.name.trim()
      ? authUser.user_metadata.name.trim()
      : '';
  const fullName =
    (profileRow?.full_name && profileRow.full_name.trim()) ||
    metaName ||
    (email.includes('@') ? email.split('@')[0] : 'Usuario');

  const resolvedRole: 'admin' | 'vendedor' = isAuthorizedAdminEmail(email)
    ? 'admin'
    : profileRow?.role
    ? normalizeRole(profileRow.role)
    : authUser.app_metadata?.role
    ? normalizeRole(authUser.app_metadata.role)
    : normalizeRole(authUser.user_metadata?.role);

  return {
    id: authUser.id,
    email,
    full_name: fullName,
    role: resolvedRole,
    is_banned: isUserBanned(authUser),
    last_sign_in_at: authUser.last_sign_in_at ?? null,
    created_at: authUser.created_at,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido. Usa POST.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      { error: 'Faltan variables nativas SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en la función.' },
      500
    );
  }

  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization') || '';
  const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const accessToken = tokenMatch?.[1]?.trim();

  if (!accessToken) {
    return jsonResponse({ error: 'No autorizado: falta el token de sesión.' }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // 1. Validar identidad del solicitante contra Supabase Auth
  const { data: callerData, error: callerError } = await supabaseAdmin.auth.getUser(accessToken);
  if (callerError || !callerData?.user) {
    return jsonResponse({ error: 'Sesión inválida o expirada. Inicia sesión nuevamente.' }, 401);
  }

  const caller = callerData.user;

  // 2. Verificar privilegios de Administrador (nunca confiar en el rol del frontend)
  const isAdmin = await verifyCallerIsAdmin(supabaseAdmin, caller);
  if (!isAdmin) {
    return jsonResponse(
      { error: 'Acceso denegado: solo administradores pueden gestionar usuarios.' },
      403
    );
  }

  let body: ManageRequestBody;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'El cuerpo de la petición no es JSON válido.' }, 400);
  }

  const action = body?.action;
  const payload = body?.payload && typeof body.payload === 'object' ? body.payload : {};

  try {
    // ACTION: list
    if (action === 'list') {
      const { data: listData, error: listError } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 200,
      });

      if (listError) {
        return jsonResponse({ error: `No se pudo listar usuarios: ${listError.message}` }, 500);
      }

      const profileMap = new Map<string, { full_name?: string; role?: string }>();
      try {
        const { data: profiles } = await supabaseAdmin
          .from('profiles')
          .select('id, user_id, full_name, role');
        if (Array.isArray(profiles)) {
          for (const row of profiles as Array<{
            id?: string;
            user_id?: string;
            full_name?: string;
            role?: string;
          }>) {
            const entry = { full_name: row.full_name, role: row.role };
            if (row.user_id) profileMap.set(row.user_id, entry);
            if (row.id) profileMap.set(row.id, entry);
          }
        }
      } catch (err) {
        console.warn('No se pudo consultar public.profiles al listar:', err);
      }

      const users = (listData?.users || [])
        .map((u) => serializeUser(u, profileMap))
        .sort((a, b) => {
          if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });

      return jsonResponse({ users }, 200);
    }

    // ACTION: create
    if (action === 'create') {
      const fullName = typeof payload.full_name === 'string' ? payload.full_name.trim() : '';
      const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
      const password = typeof payload.password === 'string' ? payload.password : '';
      const role = normalizeRole(payload.role);

      if (!fullName) {
        return jsonResponse({ error: 'El nombre completo es obligatorio.' }, 400);
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return jsonResponse({ error: 'Ingresa un correo electrónico válido.' }, 400);
      }
      if (password.length < 6) {
        return jsonResponse({ error: 'La contraseña debe tener al menos 6 caracteres.' }, 400);
      }

      const { data: createdData, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          role,
        },
        app_metadata: {
          role,
        },
      });

      if (createError || !createdData?.user) {
        const msg = createError?.message || 'No se pudo crear el usuario.';
        const friendly = /already registered|already exists/i.test(msg)
          ? 'Ya existe un usuario registrado con ese correo electrónico.'
          : msg;
        return jsonResponse({ error: friendly }, 400);
      }

      const createdUser = createdData.user;
      await upsertProfileRow(supabaseAdmin, {
        id: createdUser.id,
        email,
        full_name: fullName,
        role,
      });

      return jsonResponse(
        {
          user: {
            id: createdUser.id,
            email,
            full_name: fullName,
            role,
            is_banned: false,
            last_sign_in_at: null,
            created_at: createdUser.created_at,
          },
        },
        200
      );
    }

    // ACTION: toggle_status
    if (action === 'toggle_status') {
      const userId = typeof payload.user_id === 'string' ? payload.user_id.trim() : '';
      const shouldBan = Boolean(payload.ban);

      if (!userId) {
        return jsonResponse({ error: 'Falta el identificador del usuario (user_id).' }, 400);
      }

      if (userId === caller.id && shouldBan) {
        return jsonResponse(
          { error: 'No puedes suspender tu propia cuenta de administrador.' },
          400
        );
      }

      const { data: updatedData, error: updateError } =
        await supabaseAdmin.auth.admin.updateUserById(userId, {
          ban_duration: shouldBan ? BAN_DURATION_FOREVER : 'none',
        });

      if (updateError || !updatedData?.user) {
        return jsonResponse(
          { error: updateError?.message || 'No se pudo actualizar el estado del usuario.' },
          400
        );
      }

      return jsonResponse(
        {
          ok: true,
          user_id: userId,
          is_banned: shouldBan,
        },
        200
      );
    }

    // ACTION: reset_password
    if (action === 'reset_password') {
      const userId = typeof payload.user_id === 'string' ? payload.user_id.trim() : '';
      const newPassword = typeof payload.new_password === 'string' ? payload.new_password : '';

      if (!userId) {
        return jsonResponse({ error: 'Falta el identificador del usuario (user_id).' }, 400);
      }
      if (newPassword.length < 6) {
        return jsonResponse(
          { error: 'La nueva contraseña debe tener al menos 6 caracteres.' },
          400
        );
      }

      const { error: resetError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        password: newPassword,
      });

      if (resetError) {
        return jsonResponse(
          { error: resetError.message || 'No se pudo cambiar la contraseña.' },
          400
        );
      }

      return jsonResponse({ ok: true, user_id: userId }, 200);
    }

    return jsonResponse(
      { error: `Acción no válida (${String(action || '')}). Usa list, create, toggle_status o reset_password.` },
      400
    );
  } catch (err: any) {
    console.error('Error interno en manage-users:', err);
    return jsonResponse(
      { error: err?.message || 'Error interno en la gestión de usuarios.' },
      500
    );
  }
});
