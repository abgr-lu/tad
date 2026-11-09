// src/app/api/download/[filename]/route.js
import { readFile, access } from 'fs/promises';
import { constants } from 'fs';
import { join } from 'path';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const resolvedParams = await params;
    const rawFilename = resolvedParams?.filename;

    if (!rawFilename) {
      return NextResponse.json({ error: "Filename parameter is missing" }, { status: 400 });
    }

    const decodedFilename = decodeURIComponent(rawFilename);
    const safeFilename = decodedFilename.split(/[\\/]/).pop();

    if (!safeFilename || safeFilename.includes('..')) {
      return NextResponse.json({ error: "Invalid filename format" }, { status: 400 });
    }

    // 1. Verificación de sesión en cookies
    const cookieStore = await cookies();
    const token = cookieStore.get('session_token')?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      );
    }

    // 2. Consulta de validación de suscripción en PostgreSQL (incluyendo u.email)
    const userQuery = `
      SELECT u.id, u.email, u.super, u.premium, u.subscription_ends_at 
      FROM users u 
      JOIN sessions s ON u.id = s.user_id 
      WHERE s.session_token = $1
    `;
    const userRes = await query(userQuery, [token]);
    const user = userRes.rows?.[0];

    if (!user) {
      return NextResponse.json(
        { error: "Session invalid or expired. Please sign in again." },
        { status: 401 }
      );
    }

    // 3. Verificación de fecha de vencimiento
    const now = new Date();
    const isExpired = !user.subscription_ends_at || new Date(user.subscription_ends_at) < now;

    if (!user.premium || isExpired) {
      return NextResponse.json(
        { error: "An active subscription is required to download institutional financial models." },
        { status: 403 }
      );
    }

    // 4. Búsqueda y lectura del archivo en disco
    const filePath = join(process.cwd(), 'private_storage', 'excel_models', safeFilename);

    try {
      await access(filePath, constants.R_OK);
      const fileBuffer = await readFile(filePath);

      // 5. REGISTRO ÚNICO DE LA DESCARGA (CON FILTRO ANTI-DUPLICADOS DE 30 SEGUNDOS)
      try {
        // Ignoramos si es una petición fantasma de pre-carga (prefetch) del navegador
        const purpose =
          request.headers.get('purpose') ||
          request.headers.get('sec-purpose') ||
          request.headers.get('x-moz') ||
          '';
        const isPrefetch = purpose.toLowerCase().includes('prefetch');

        if (!isPrefetch) {
          const userEmail = String(user.email || `User ID #${user.id}`).trim();

          // Solo inserta la línea si el mismo usuario NO ha registrado este mismo archivo en los últimos 30 segundos
          await query(
            `INSERT INTO download_logs (user_name, model_name, downloaded_at)
             SELECT $1::varchar, $2::varchar, NOW()
             WHERE NOT EXISTS (
               SELECT 1 FROM download_logs
               WHERE user_name = $1::varchar
                 AND model_name = $2::varchar
                 AND downloaded_at > NOW() - INTERVAL '30 seconds'
             )`,
            [userEmail, safeFilename]
          );
        }
      } catch (logError) {
        console.error("Warning: Could not insert download log:", logError);
      }

      // 6. Envío del archivo Excel al navegador
      return new NextResponse(fileBuffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${safeFilename}"`,
          'Cache-Control': 'no-store, max-age=0',
        },
      });
    } catch (fileError) {
      console.error("File not found on disk:", safeFilename);
      return NextResponse.json(
        { error: "The requested Excel model was not found on the server." },
        { status: 404 }
      );
    }
  } catch (error) {
    console.error("API Security / Download Error:", error);
    return NextResponse.json(
      { error: "Internal server error while processing the download." },
      { status: 500 }
    );
  }
}