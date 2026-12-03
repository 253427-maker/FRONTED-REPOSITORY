# cms-frontend

Prototipo académico de consola web en **React + Vite + TypeScript + React Router + CSS Modules + `fetch` nativo** para consumir la especificación `cms-core-api`.

## Alcance del prototipo

Consume los **7 endpoints del MVP**:
1. `GET /api/v1/templates`
2. `POST /api/v1/documents`
3. `GET /api/v1/documents/{document_id}`
4. `PUT /api/v1/documents/{document_id}`
5. `POST /api/v1/documents/{document_id}/publish`
6. `POST /api/v1/documents/{document_id}/archive`
7. `DELETE /api/v1/documents/{document_id}`

Para encontrar documentos sin `GET /api/v1/documents` en la API, combina:
- **Historial local en `localStorage`** (`src/storage/recentDocs.ts`)
- **Acceso directo por `document_id` en la URL** (`/documents/:documentId`)

## Ejecución local

```powershell
cd cms-frontend
npm install
npm run dev
```

Abre la URL local mostrada por Vite (`http://localhost:5173` o `http://127.0.0.1:5173`).

Por defecto apunta a `http://localhost:8000` (el backend tiene CORS habilitado para `localhost:5173` y `127.0.0.1:5173`). Puedes cambiar la URL de la API creando un `.env` con:

```env
VITE_API_BASE_URL=http://localhost:8000
```

## Compilación de verificación

```powershell
npm run build
```

## Manejo de respuestas asíncronas (`HTTP 202`) y rutas fuera del MVP

- **Publicar (`POST .../publish`) y editar documento publicado (`PUT /api/v1/documents/{document_id}`)**: el cliente HTTP (`src/api/client.ts`) conserva el código de estado; cuando el backend responde `202 Accepted` (por ejemplo con `CMS_SIMULATE_ASYNC_202=true`), `EditorPage` muestra un aviso de proceso en segundo plano con el botón **Actualizar estado** (`GET`) sin afirmar que la compilación externa ya terminó.
- **Revisión (`POST .../submit-review`)**: queda fuera de la interfaz de este MVP inicial (por no contar con Agente Experto externo confirmado), aunque el backend sí implementa su respuesta `200`/`202` y está cubierta por `pytest`.

## Protección básica de escrituras (`X-API-Key`)

- La barra superior permite ingresar la clave de acceso configurada en el backend (`CMS_ADMIN_TOKEN`) para enviarla en la cabecera `X-API-Key`.
- La clave se guarda **únicamente en `sessionStorage` del navegador**; nunca se almacena en variables `VITE_*` ni en el código fuente. Es una protección básica para la demostración, no un sistema de autenticación completo.
