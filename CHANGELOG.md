# Changelog — QuetzalMail

Todos los cambios relevantes de **QuetzalMail** se documentan en este archivo.
El versionado es independiente del proyecto upstream y sigue Semantic Versioning.

## [1.0.0] - 2026-12-06

- **Base upstream:** Mailflare `v0.5.7` (commit `4bfd814`)

### Agregado
- Rebranding completo a **QuetzalMail** (interfaz, metadatos, íconos y correos transaccionales).
- Integración con servidor propio de licencias comerciales (Pro y Team).
- Logotipo PNG embebido en la cabecera del correo de recuperación de contraseña.
- Manejo controlado en el compositor para respetar el límite de 50 destinatarios de Resend sin errores de renderizado.

### Sincronización con upstream
Para consultar cambios nuevos de Mailflare a partir de esta base:

```bash
git fetch upstream --tags
git log --oneline 4bfd814..upstream/main
```
