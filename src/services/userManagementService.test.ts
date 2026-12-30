import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWhatsAppAccessMessage,
  generateSecurePassword,
  resolveManageUsersErrorMessage,
} from './userManagementService';

test('1. generateSecurePassword genera contraseña segura de longitud solicitada y clases mixtas', () => {
  const pwd = generateSecurePassword(14);
  assert.equal(pwd.length, 14);
  assert.match(pwd, /[A-Z]/);
  assert.match(pwd, /[a-z]/);
  assert.match(pwd, /[0-9]/);
  assert.match(pwd, /[!@#$%&*\-_+]/);
});

test('2. buildWhatsAppAccessMessage incluye nombre, correo, contraseña, rol y URL', () => {
  const msg = buildWhatsAppAccessMessage({
    fullName: 'Mariana Soto',
    email: 'mariana@grupochimal.com.mx',
    password: 'Temp#2026!',
    role: 'vendedor',
    appUrl: 'https://cotizador.grupochimal.com.mx',
  });
  assert.match(msg, /Mariana Soto/);
  assert.match(msg, /mariana@grupochimal\.com\.mx/);
  assert.match(msg, /Temp#2026!/);
  assert.match(msg, /Vendedor/);
  assert.match(msg, /https:\/\/cotizador\.grupochimal\.com\.mx/);
});

test('3. resolveManageUsersErrorMessage prioriza error del servidor y traduce errores técnicos', () => {
  assert.equal(
    resolveManageUsersErrorMessage({ error: 'No puedes suspender tu propia cuenta.' }, null),
    'No puedes suspender tu propia cuenta.'
  );
  assert.match(
    resolveManageUsersErrorMessage(null, { message: 'Edge Function returned a non-2xx status code' }) || '',
    /manage-users/i
  );
  assert.equal(resolveManageUsersErrorMessage({ users: [] }, null), null);
});
