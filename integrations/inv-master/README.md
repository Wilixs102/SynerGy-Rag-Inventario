# Sysito dentro de INV-master

El botón **Consultar a Sysito** aparece en el menú compartido de INV-master cuando hay una sesión válida. Abre un panel con el asistente por texto y voz. Las preguntas usan la API de consultas de SynerGy y los resultados aparecen dentro del panel.

## Qué necesitas

- Una copia operativa de **INV-master** con SQLPage y los archivos `Web` y `sqlpage/templates`. Usa tu configuración de SQL Server y una cuenta de prueba autorizada.
- Este repositorio de **Sysito** en la rama `codex/inv-master-sysito`. Configúralo según el [README de SynerGy](../../README.md). Para la voz, sigue la [guía de voz local](../../docs/voz-local-v2.md).

## Aplicar la integración

En PowerShell, desde la carpeta que contiene las dos copias:

```powershell
$parche = (Resolve-Path '.\SynerGy-Rag-Inventario\integrations\inv-master\inv-master.patch').Path
Set-Location .\Inv-master
git -c core.whitespace=cr-at-eol apply --check --ignore-space-change "$parche"
if ($LASTEXITCODE -ne 0) { throw 'El parche requiere revisión para esta versión de INV-master.' }
git -c core.whitespace=cr-at-eol apply --ignore-space-change "$parche"
```

El parche agrega los recursos del panel y adapta las páginas que usan `app_nav`. La comprobación previa permite detectar diferencias con tu copia de INV-master.

## Demostrarlo en local

1. En la copia de Sysito, inicia la API desde la raíz del repositorio con `dotnet run --project .\SynerGy-Rag-Inventario --launch-profile https`. Abre [Sysito](https://localhost:7079/) y comprueba que el navegador reconozca el certificado local. Inicia también el servicio de voz si vas a usar el micrófono.
2. En la copia de INV-master, inicia SQLPage en la dirección local y conserva su configuración existente de base de datos.

   ```powershell
   $env:SQLPAGE_LISTEN_ON = '127.0.0.1:9898'
   .\sqlpage.exe
   ```

3. Abre [INV-master](http://127.0.0.1:9898/Activos/index.sql), inicia sesión y pulsa **Consultar a Sysito**. Escribe «¿Cuántas laptops hay disponibles?» o usa **Hablar con Sysito**. Cierra el panel con **Esc** o con la **×**.

La integración está configurada para los orígenes locales de INV-master en el puerto `9898` y la API de Sysito en `https://localhost:7079`. Las credenciales, bases de datos y los modelos se configuran en cada equipo.

## Verificar la conexión al inventario

Configura `ConnectionStrings:ActivosInformaticos` en Sysito con una cuenta de lectura para la misma base SQL Server que usa INV-master. En PowerShell 7 puedes definir la conexión para la sesión en la que vas a iniciar Sysito.

```powershell
$env:ConnectionStrings__ActivosInformaticos = Read-Host -Prompt 'Conexión de lectura de SQL Server' -MaskInput
dotnet run --project .\SynerGy-Rag-Inventario --launch-profile https
```

En el navegador, [el diagnóstico de conexión](https://localhost:7079/api/diagnostico/sql) debe mostrar `conectado: true`. En el panel, pulsa **Disponibilidad** para consultar las laptops y ver el resultado al terminar. Esta consulta usa la vista `dbo.VistaEquipo` mediante la ruta validada de Proyecto-RAG.

Si ya aplicaste el parche anterior, puedes actualizar Sysito desde esta rama, reiniciar su API y recargar INV-master para obtener el indicador de conexión y la visualización directa de los resultados.
