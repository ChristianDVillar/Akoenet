# AkoeNet

> **HISTORICAL monorepo** · 16 dic 2026  
> Cliente / docs vigentes → **`D:\akoenet-client`** (repo `akoenet-client`)  
> No tratar `frontend/` de este árbol como cliente SoT. Backend API puede vivir en checkout propio.  
> Detalle → [`docs/README.md`](./docs/README.md)

Plataforma de comunidad en tiempo real *(árbol legacy)*.

## Modelo recomendado (open-core / híbrido)

Puedes usar **un solo repositorio por ahora** y separar qué promocionas y qué mantienes cerrado:

| Parte | Repo GitHub | Estado en este monorepo |
|--------|-------------|-------------------------|
| Cliente web / app (Vite, Capacitor, Tauri) | Público cuando decidas | [`frontend/`](./frontend/) |
| SDK HTTP para integraciones | Público | [`packages/sdk/`](./packages/sdk/) (MIT) |
| Ejemplo tipo bot / script | Público | [`examples/bot/`](./examples/bot/) (MIT) |
| API Node, base de datos, lógica servidor | **Privado recomendado** | [`backend/`](./backend/) hoy vive aquí: conviene **extraerlo** a un repo privado `akonet-backend` y dejar en el público solo `frontend` + `packages/sdk` + `examples` |

Para el **split real** del backend: crea un repositorio vacío privado, copia solo la carpeta `backend/` (o usa `git filter-repo` si necesitas historial). No hace falta “blanco o negro”: el código del backend puede seguir en tu máquina/ci privado mientras el cliente y el SDK son los que atraen contribuciones.

Licencias: el árbol por defecto sigue el [`LICENSE`](./LICENSE) de la raíz; el SDK y el ejemplo de bot van bajo MIT — ver [`NOTICE`](./NOTICE).

### SDK (público)

```bash
cd packages/sdk
npm run check
```

Uso desde Node 18+:

```javascript
import { AkoeNetClient } from 'akoenet-sdk'

const client = new AkoeNetClient({ baseUrl: 'https://tu-api' })
await client.loginAndSetToken({ email: '…', password: '…' })
const servers = await client.listServers()
```

Publicar en npm (opcional): `cd packages/sdk && npm publish --access public` (tras login en npm).

### Ejemplo bot / script

```bash
cd examples/bot
cp .env.example .env
npm install
npm start
```

Solo usa **REST**. El chat en tiempo real del producto usa **Socket.IO**; para enviar mensajes como un bot real habría que añadir cliente `socket.io-client` y los eventos que expone el backend.

### Seguridad antes de abrir el repo

- Revisa el historial (`git log`) y **rota** cualquier clave que haya podido subirse por error.
- Mantén secretos solo en `.env` / panel del host; en repo solo [`backend/.env.example`](./backend/.env.example) y [`frontend/.env.example`](./frontend/.env.example).

## Roadmap público (orientativo)

- [ ] API HTTP documentada estable (OpenAPI ya expone `/docs` en el backend en entornos que lo habiliten).
- [ ] Tokens de bot de primera clase (si encaja con tu producto).
- [ ] Ejemplo con Socket.IO para enviar/recibir mensajes.
- [ ] Repo o workspace solo-frontend una vez el backend esté en privado aparte.

## Documentación

| | |
|--|--|
| Guía pública (arquitectura y uso general) | [docs/GUIA_PUBLICA.md](./docs/GUIA_PUBLICA.md) |
| Guía técnica pública (sanitizada) | [docs/ESTRUCTURA_PUBLICA_SANITIZADA.md](./docs/ESTRUCTURA_PUBLICA_SANITIZADA.md) |
| Guía interna de operación (equipo) | [docs/ESTRUCTURA_Y_FUNCIONAMIENTO.md](./docs/ESTRUCTURA_Y_FUNCIONAMIENTO.md) |
| Índice breve `docs/` | [docs/README.md](./docs/README.md) |
| Frontend (build, desktop, mobile) | [frontend/README.md](./frontend/README.md) |

Textos legales del producto: carpeta `docs/legal/`. Licencia por defecto del repositorio (no MIT global): `LICENSE` en la raíz.
