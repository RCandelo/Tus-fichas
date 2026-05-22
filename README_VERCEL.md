# Gestión de Loterías y Rifas (Vercel + MongoDB Atlas)

Esta aplicación utiliza **MongoDB Atlas** para la base de datos y **Vercel** para el despliegue serverless.

## Configuración en Vercel

Debes añadir las siguientes **Environment Variables** en tu proyecto de Vercel:

1.  `MONGODB_URI`: Tu cadena de conexión de MongoDB Atlas (Proporcionada en la integración).
2.  `MONGODB_DB`: El nombre de la base de datos (ej: `loteria_db`).
3.  `JWT_SECRET`: Una cadena secreta para la seguridad de los tokens.
4.  `BLOB_READ_WRITE_TOKEN`: Token para la gestión de imágenes (Vercel Blob).

## Características Implementadas

- **Base de Datos NoSQL**: Migración completa a esquemas de documentos para mayor flexibilidad.
- **Autenticación JWT**: Registro/Login seguro para Organizadores y Compradores.
- **Multitenencia**: Aislamiento de datos por Organizador.
- **Validación Automatizada**: Control ríguido de múltiplos de 5 en Lotería.
- **Invitaciones**: Enlaces directos a sorteos específicos mediante códigos únicos.

## Instalación Local

Para probarlo localmente antes de subir a Vercel:
1. Asegúrate de tener un archivo `.env` con las variables mencionadas.
2. Ejecuta `npm install`.
3. Ejecuta `npm run dev` para el frontend y asegúrate de que el backend sea compatible con tu entorno local (ej. usando `vercel dev`).
