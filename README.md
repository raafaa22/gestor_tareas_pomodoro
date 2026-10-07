# gestor_tareas_pomodoro

PWA personal para organizar el Máster en Desarrollo de Software (UGR 2026-27):
tareas por asignatura ordenadas por urgencia, pomodoro por tarea, horario de clases
editable con arrastrar y soltar, criterios de evaluación con cálculo de nota y
sincronización con Google Calendar.

- **Stack:** React + TypeScript + Vite + Tailwind, `vite-plugin-pwa`, `@dnd-kit`.
- **Datos:** Firebase Firestore (caché offline, sincronización en tiempo real entre dispositivos).
- **Acceso:** login con Google una vez por dispositivo; solo las cuentas de `firestore.rules`.
- **Hosting:** Firebase Hosting (CDN estático, siempre disponible).
- **Calendar:** Google Identity Services + Calendar API desde el navegador (scope `calendar.events`).

Sin `.env.local` la app arranca en **modo local** (datos solo en ese navegador), útil para probar.

## Desarrollo

```bash
npm install
npm run dev
```

## Puesta en marcha (una sola vez)

Todo con la cuenta **raafarj9@gmail.com**.

### 1. Firebase

1. <https://console.firebase.google.com> → **Crear proyecto** (Analytics no hace falta).
2. **Build → Firestore Database → Crear base de datos** → modo producción, región `europe-southwest1` (Madrid).
3. **Build → Authentication → Comenzar → Sign-in method → Google** → habilitar.
4. **Configuración del proyecto → Tus apps → Web (`</>`)** → registrar la app y copiar los valores a `.env.local`
   (partiendo de `.env.example`). En `VITE_FIREBASE_AUTH_DOMAIN` pon `<id-proyecto>.web.app`.

### 2. Google Calendar (Google Cloud, mismo proyecto)

1. <https://console.cloud.google.com> → selecciona el proyecto de Firebase.
2. **APIs y servicios → Biblioteca → Google Calendar API → Habilitar**.
3. **Google Auth Platform / Pantalla de consentimiento OAuth**: tipo *Externo*, nombre de la app y email de soporte.
   - **Público → Usuarios de prueba:** `e.rsa22@go.ugr.es` y `raafarj9@gmail.com`.
   - **Acceso a datos → Añadir scope:** `.../auth/calendar.events`.
4. **Credenciales → ID de cliente OAuth 2.0 → "Web client (auto created by Google Service)"**:
   - **Orígenes de JavaScript autorizados:** `http://localhost:5173`, `https://<id-proyecto>.web.app`, `https://<id-proyecto>.firebaseapp.com`.
   - Copia el *ID de cliente* a `VITE_GOOGLE_CLIENT_ID`.

> Al conectar Calendar, Google mostrará "app no verificada": es normal en una app personal → *Continuar*.
> Si con la cuenta de la UGR aparece "bloqueada por el administrador", usa el Gmail
> (`VITE_CALENDAR_HINT=raafarj9@gmail.com`) y comparte ese calendario con la cuenta de la UGR.

### 3. Despliegue

```bash
npx firebase-tools login
npx firebase-tools use --add
npm run deploy
```

`npm run deploy` compila y publica Hosting + reglas de Firestore. La app queda en
`https://<id-proyecto>.web.app`; desde ahí se instala como PWA (móvil: *Añadir a pantalla de inicio*;
escritorio: icono de instalar en la barra de direcciones).

## Datos iniciales

En el primer arranque se cargan (una sola vez) las asignaturas, el horario de ambos
cuatrimestres (`src/data/seed/sessions.ts`, transcrito de los PDF oficiales), los hitos
del TFM y los criterios de evaluación conocidos (`docs/criterios-evaluacion.md`).
A partir de ahí todo se edita desde la app.
