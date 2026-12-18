# TireOps: frontend

Cliente de TireOps (React 18, Vite 6, Tailwind 4, MUI 6, react-router 7, react-hook-form, recharts, Sentry).
Es el mismo código para tres destinos: web (Vercel), app de escritorio (Electron) y app Android (Capacitor).
La documentación general vive en el repo raíz: [controlCubiertas](https://github.com/Lunatico0/controlCubiertas).

## Comandos

| Comando | Qué hace |
|---------|----------|
| `npm run dev` | Servidor de desarrollo (necesita `VITE_API_URL` en `.env`) |
| `npm test` | vitest + jsdom + testing-library (`src/tests/`) |
| `npm run lint` | eslint |
| `npm run build:web` | Build para Vercel (`base: '/'`, BrowserRouter) |
| `npm run build:electron` | Build para Electron, sale a `../desktop/build` (`base: './'`, HashRouter) |
| `npm run build:android` | Build para Android, sale a `../mobile/www` |
| `npm run check:case` | Imports con el case exacto del filesystem |
| `npm run check:dead` | Archivos de `src/` que no se alcanzan desde `main.jsx` |
| `npm run check:bundle` | Peso de los chunks (requiere `dist/`) |

Un build cruzado (por ejemplo `dist/` de web dentro de Electron) deja rutas rotas y sin error visible.

## Estructura de `src/`

| Carpeta | Contenido |
|---------|-----------|
| `components/Operativa` | App del operario: inicio, cubiertas, vehículos, ejes, guía |
| `components/Portal` | Panel administrativo (solo tenant-admin): resumen, usuarios, empresa, comprobantes, reportes |
| `components/common` | Todo lo compartido. No duplicar acá abajo lo que ya existe |
| `components/Auth`, `Layout`, `Updater`, `dialog` | Login, recuperar contraseña, menú lateral, actualizador, modales |
| `api` | Cliente axios con refresh de token compartido |
| `hooks`, `context`, `utils`, `constants` | Lógica reutilizable (`usePrintEngine`, tokens de diseño, etc.) |
| `platform` | Adaptadores de Android (actualizador e impresión nativa) |
| `tests` | Suite de vitest |

Imports siempre por alias (`@/`, `@components`, `@context`, `@constants`, `@utils`, `@hooks`, `@api`).

## Variables de entorno

| Variable | Qué hace |
|----------|----------|
| `VITE_API_URL` | URL del backend (obligatoria en dev; los builds de escritorio y Android la traen fija) |
| `VITE_SENTRY_DSN` | Opcional. Sin DSN, Sentry queda apagado |
| `VITE_DEMO_LOGIN` | Opcional. `true` muestra las credenciales de la demo en el login (se hornea en el build) |

## Gotchas

- Un input propio que recibe `{...register()}` de react-hook-form tiene que ir con `forwardRef`.
- El diseño sale de `src/index.css` (variables CSS) y `@utils/tokens`. Ver `ART-DIRECTION.md` en el repo raíz.
