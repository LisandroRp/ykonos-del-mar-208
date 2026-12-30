# Ykonos del Mar

Guías de estadía por departamento. El 208 se carga automáticamente con los datos de la guía original.

## Probar en local

Con Node.js 24 o superior:

```sh
npm ci
npm run setup:local
npm run dev -- --hostname 127.0.0.1
```

Entrá a [localhost:3000/login](http://localhost:3000/login) con el usuario y la contraseña que quedaron en `.env.local`. Esas variables se usan para crear el primer superadmin al abrir la base por primera vez. La base guarda los cambios en `.ykonos-local/guide.sqlite`. La configuración y la base son locales y están ignoradas por Git.

El superadmin abre todos los departamentos desde `/admin` y puede dar de alta o reasignar usuarios. Cada usuario común entra directamente al editor de su departamento. Por ejemplo, `/208` pide sesión de administración. Desde **Vista previa** se puede revisar el contenido guardado.

En **Enlaces de huéspedes** están el permanente y el renovable. Ambos siguen el formato `/208/<código>`. Renovar el segundo corta el acceso anterior, incluidas sus sesiones. El permanente se mantiene. Las sesiones de huéspedes duran siete días y se pueden iniciar de nuevo con un código vigente.

## Comprobaciones

```sh
npm run lint
npm run typecheck
npm run test:accounts
npm run build
```

Para probar la compilación con `npm start` por HTTP en la propia máquina, usá `YKONOS_LOCAL_HTTP=1 npm start -- --hostname 127.0.0.1`. Para la prueba local con una base aparte, podés definir `YKONOS_DB_PATH`.

## Supabase y Vercel

La aplicación usa PostgreSQL cuando está definida la variable privada `DATABASE_URL`.
La conexión pasa por el Transaction pooler de Supabase, con sentencias preparadas
desactivadas y hasta dos conexiones por instancia. El certificado público
`database/supabase-ca.crt` se incluye en la compilación para verificar TLS.

Las tablas están en el esquema privado `ykonos`, con RLS activado y sin permisos
para `anon` ni `authenticated`. La aplicación consulta desde el servidor y valida
los permisos de cada cuenta. La Data API puede permanecer desactivada.

Para importar la base SQLite local, configurá `DATABASE_URL` en `.env.local` y ejecutá:

```sh
npm run db:migrate
```

La contraseña dentro de la URI debe estar codificada como URL. La migración crea
un respaldo SQLite en `.ykonos-local/backups/` e importa departamentos, cuentas,
contraseñas hasheadas, enlaces y plantilla en una transacción. Las sesiones se
inician de nuevo. Una segunda ejecución con el mismo origen conserva los datos
remotos. Si el origen cambió o el destino ya tiene otros datos, el script se detiene
para evitar sobrescribirlos.

En Vercel, importá este repositorio como proyecto Next.js con Node.js 24 y agregá
`DATABASE_URL` como variable sensible de Production. Para Preview usá una base de
pruebas si vas a editar datos. En producción las cookies se envían por HTTPS.
La base ya debe estar migrada antes del primer despliegue. La importación se ejecuta
desde la terminal local, fuera del proceso de build. Al configurar el dominio final,
definí `NEXT_PUBLIC_SITE_URL` con su URL HTTPS.

Fuentes del certificado y la conexión:

- https://supabase.com/docs/guides/integrations/build-a-supabase-oauth-integration/database-token-access-for-trusted-partners
- https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt
- https://supabase.com/docs/guides/database/connecting-to-postgres

## Administración de cuentas

Se pueden crear varios superadmins desde el panel. El rol Dueño requiere un
departamento y permite editar solamente su guía y sus enlaces. El rol Superadmin
permite administrar todas las unidades, las cuentas y la plantilla.

El panel permite cambiar roles, reasignar departamentos, activar o desactivar
cuentas y restablecer contraseñas. Los cambios cierran las sesiones de la cuenta
afectada. Siempre debe quedar al menos un superadmin activo, incluso ante cambios
simultáneos.

Antes de publicar esta versión sobre una base que ya fue migrada, ejecutá:

```sh
npm run db:update-accounts
```

Esta actualización agrega el estado activo a las cuentas existentes y permite
varios superadmins. No es necesario reimportar la base SQLite. Para probar estos
cambios en local antes de actualizar Supabase, ejecutá
`DATABASE_URL= npm run dev -- --hostname 127.0.0.1` para usar la copia SQLite local.

El superadmin puede descargar un respaldo JSON desde el panel. Incluye las guías,
la plantilla, los enlaces privados y las cuentas con sus contraseñas hasheadas.
Guardalo como información privada. Las sesiones abiertas quedan fuera del respaldo.
