// src/app/api/admin/update/route.js
import { query } from '@/lib/db';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function PUT(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('session_token')?.value;

    // Verificar permisos de Super Admin
    const userRes = await query(
      'SELECT u.super FROM users u JOIN sessions s ON u.id = s.user_id WHERE s.session_token = $1',
      [token]
    );

    if (!userRes.rows[0]?.super) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const { table, id, data } = await request.json();

    if (!table || !id || !data) {
      return NextResponse.json({ error: "Faltan parámetros obligatorios" }, { status: 400 });
    }

    // Columnas oficiales existentes en la tabla users
    const allowedColumns = [
      'name',
      'email',
      'country',
      'shipping_access',
      'shipping_expires_at',
      'mining_access',
      'mining_expires_at',
      'excel_access',
      'excel_expires_at',
      'trial_ends_at',
      'premium',
      'super'
    ];

    // Filtrar claves válidas
    const keys = Object.keys(data).filter((k) => allowedColumns.includes(k));

    if (keys.length === 0) {
      return NextResponse.json({ error: "No hay campos válidos para actualizar" }, { status: 400 });
    }

    // Limpiar cadenas vacías en fechas para guardarlas como null
    const values = keys.map((k) => {
      const val = data[k];
      return val === "" ? null : val;
    });

    const setClause = keys.map((k, i) => `"${k}" = $${i + 1}`).join(', ');
    const sql = `UPDATE "${table}" SET ${setClause} WHERE id = $${keys.length + 1} RETURNING id;`;

    await query(sql, [...values, id]);

    return NextResponse.json({ message: "Actualizado con éxito" });
  } catch (error) {
    console.error("Error en PUT /api/admin/update:", error);
    return NextResponse.json({ error: error.message || "Error al actualizar" }, { status: 500 });
  }
}