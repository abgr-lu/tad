// src/lib/permissions.js

/**
 * Evalúa los permisos activos de un usuario según su rol,
 * el estado de su prueba gratuita de 24 horas y sus suscripciones pagadas.
 * Exige DOBLE CONDICIÓN independiente por módulo: check activado (true) Y fecha de expiración vigente (> ahora).
 *
 * @param {Object} user - Registro del usuario extraído de la base de datos
 * @returns {Object} Permisos calculados
 */
export function getUserPermissions(user) {
  if (!user) {
    return {
      canAccessShipping: false,
      canAccessMining: false,
      canDownloadExcel: false,
      hasShipping: false,
      hasMining: false,
      hasExcel: false,
      isTrialActive: false,
      isSuper: false,
    };
  }

  // 1. Superadmin tiene acceso irrestricto a todo
  if (user.super) {
    return {
      canAccessShipping: true,
      canAccessMining: true,
      canDownloadExcel: true,
      hasShipping: true,
      hasMining: true,
      hasExcel: true,
      isTrialActive: false,
      isSuper: true,
    };
  }

  const now = new Date();
  const isFutureDate = (dateVal) => (dateVal ? new Date(dateVal) > now : false);

  // 2. Comprobar si la prueba gratuita de 24 horas sigue activa
  const isTrialActive = isFutureDate(user.trial_ends_at);

  // 3. Doble condición obligatoria e independiente por módulo: check === true Y fecha_expires_at > ahora
  const hasPaidShipping =
    Boolean(user.shipping_access) && isFutureDate(user.shipping_expires_at);

  const hasPaidMining =
    Boolean(user.mining_access) && isFutureDate(user.mining_expires_at);

  // Excel Platform: ESTRICTAMENTE excel_access === true Y excel_expires_at vigente (independiente de Shipping, Trial y legacy premium)
  const hasPaidExcel =
    Boolean(user.excel_access) && isFutureDate(user.excel_expires_at);

  const canAccessShipping = isTrialActive || hasPaidShipping;
  const canAccessMining = isTrialActive || hasPaidMining;
  const canDownloadExcel = hasPaidExcel;

  return {
    canAccessShipping,
    canAccessMining,
    canDownloadExcel,
    hasShipping: canAccessShipping,
    hasMining: canAccessMining,
    hasExcel: canDownloadExcel,
    isTrialActive,
    isSuper: false,
  };
}