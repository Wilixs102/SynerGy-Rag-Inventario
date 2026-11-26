# Versión 2: asistente de voz local

## Qué implementa

El micrófono captura una pregunta al pulsar **Hablar con el asistente**. La API .NET remite el audio al servicio faster-whisper en `127.0.0.1:8765`. Whisper base convierte la voz española a texto en CPU, con cuantización int8. El texto se muestra y se entrega al mismo formulario de consultas existente. Ollama mantiene su función de generación y embeddings en las rutas que lo requieren; no transcribe el audio.

La respuesta hablada es un resumen de los datos realmente devueltos. Los totales se leen como cantidades; para equipos se mencionan hasta tres categorías, marcas y modelos y se remite a la pantalla para el resto. No se leen series, correos ni textos libres de actas. Las actas se presentan como evidencia histórica, no como asignaciones vigentes. No se usa otra llamada al LLM para redactar la locución.

El retrato de Sysito cambia de expresión mientras escucha, procesa la pregunta y responde. La salida usa exclusivamente una voz española que el navegador identifique como local (`localService=true`). Si no hay ninguna, se mantiene la respuesta escrita.

## Instalación en Windows

Se verificó con Python 3.14 de 64 bits. Las dependencias exactas de voz están separadas de las usadas para los informes, en `services/voz/requirements.txt`. Se necesita Internet una vez para instalar paquetes y descargar Whisper base (aproximadamente 145 MB de pesos). Después, la transcripción trabaja con archivos locales y modo offline.

Desde la raíz del repositorio:

```powershell
.\scripts\instalar-voz.ps1
.\scripts\iniciar-voz.ps1
dotnet run --project .\SynerGy-Rag-Inventario --launch-profile https
```

La API conserva la configuración de SQL y Ollama documentada en el README. Abrir `https://localhost:7079/` con el certificado de desarrollo configurado y confiable. El servicio de voz se ejecuta oculto en segundo plano; su estado se consulta en `http://127.0.0.1:8765/salud`. Los registros operativos están en `.local/voz.log` y `.local/voz.err`. Pesos, entorno virtual y registros quedan fuera de Git.

## Prueba de uso

1. Pulsar **Hablar con el asistente** y autorizar el micrófono para el sitio local.
2. Decir «Qué equipos tiene asignados Ana Demo».
3. Pulsar **Terminar y consultar**. La captura también termina automáticamente a los 28 segundos.
4. Escuchar la pregunta que repite Sysito. Confirmar o pedir una repetición por voz, o usar **Sí, consultar** y **Repetir pregunta** en la pantalla.
5. Usar **Escuchar respuesta** para repetirla o **Detener voz** para interrumpir. La consulta SQL conserva sus propios controles; detener la voz no cancela una consulta ya enviada.

Edge o Chrome requieren contexto seguro y permiso de micrófono. Si la entrada no está disponible, usar la pregunta escrita. Si falta voz de salida, instalar una voz española local en Windows y reiniciar el navegador. **Comprobar voz** permite volver a comprobar el servicio tras iniciarlo.

## Privacidad y límites

El audio se procesa en memoria, no se guarda y no se incluye en los registros del servicio. El micrófono se cierra al terminar, cancelar, ocultar la pestaña o salir. Los nombres y la pregunta transcrita siguen las reglas existentes de consulta e historial: el texto puede permanecer en el historial de las últimas 50 consultas de la pestaña. La base SQL corporativa sigue siendo la fuente de inventario; «voz local» describe el procesamiento de audio, no convierte la base corporativa en una base de esta computadora.

Se limita cada audio a 4 MiB y 30 segundos decodificados; la interfaz graba hasta 28 segundos. Hay una transcripción simultánea. Cancelar corta la espera del navegador; una inferencia que ya comenzó puede necesitar terminar en el servidor. No hay escucha permanente ni activación por palabra clave. Los nombres propios, ruido y acentos pueden producir errores: el texto reconocido es visible y editable.

## Evidencias del 21/11/2026

- Compilación .NET: sin errores ni advertencias; 120 pruebas existentes aprobadas.
- Ocho pruebas Node del resumen hablado: totales, equipos, errores, aclaraciones, actas y límites de exposición.
- Cuatro pruebas Python: audio válido, inválido, demasiado corto y demasiado largo.
- Prueba integrada con audio **sintético local**, «Cuántas laptops hay disponibles»: transcripción correcta, aproximadamente 3556 ms; consulta posterior sin error mediante `consulta_validada`, aproximadamente 2504 ms. Son observaciones individuales, no un benchmark ni una medición de precisión con usuarios reales.
- Navegador: servicio disponible, voz española local detectada, consulta escrita y resumen de resultado visibles. Falta validar captura y calidad con el micrófono real del usuario; no se declara una tasa WER medida.

Comandos reproducibles de pruebas:

```powershell
node --test tests/frontend/voz-resumen.test.cjs
.\.local\voz-venv\Scripts\python.exe -m unittest services.voz.test_audio
dotnet test tests/SynerGy.RAG.Tests
```

## Referencias técnicas

- [faster-whisper: instalación, modelos locales e inferencia](https://github.com/SYSTRAN/faster-whisper).
- [MDN: identificación de voces locales mediante localService](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService).

Whisper y Ollama usan modelos preentrenados; esta versión integra inferencia, no entrenamiento de pesos.

## Ajustes de interacción de voz (23/11/2026)

- Pausar/Continuar suspende la grabación y desactiva la pista del micrófono; el límite cuenta solamente el tiempo grabado. También pausa la respuesta hablada.
- Terminar de hablar envía el audio incluso desde una pausa. Detener cancela la captura o la transcripción pendiente.
- Indicador visible de volumen y finalización opcional después de 2 segundos de silencio, tras detectar voz. En entornos ruidosos se puede desactivar en Ajustes de voz y terminar manualmente.
- La transcripción sigue siendo local por pregunta, no en tiempo real. Se muestra al terminar la grabación, con su tiempo de procesamiento. La consulta automática queda desactivada inicialmente para revisar nombres propios.
- Captura mono con cancelación de eco, reducción de ruido y ganancia automática, cuando el dispositivo lo admite. Whisper recibe un contexto de vocabulario de inventario; no se sustituyen nombres ni se inventan identidades.
- Validación: 10 pruebas JavaScript de controles/resumen y 4 de decodificación de audio. La calidad con micrófonos reales requiere validación del usuario; no se ha medido WER.

## Conversación con confirmación oral (23/11/2026)

El flujo de voz reemplaza la revisión escrita: pregunta → repetición hablada → escucha de sí/no/cancelar → consulta solo con afirmación explícita. Una respuesta ambigua vuelve a pedir confirmación; «no» descarta la pregunta y escucha una nueva. La transcripción sigue siendo necesaria internamente para Whisper y el pipeline de consultas, pero no se muestra ni abre el editor. Los resultados del inventario siguen visibles.

La captura se cierra antes de reproducir la confirmación. Tras finalizar la voz espera 600 ms y abre el micrófono para recibir la respuesta. Una pregunta usa 2,5 segundos de silencio y la confirmación 1,4 segundos; el límite de confirmación es 10 segundos. Se puede seleccionar la entrada de audio en Ajustes de voz. Pausar suspende captura o locución; Detener cancela la conversación pendiente. Cambiar de pestaña también la cancela.

Validación: 14 pruebas JavaScript, incluyendo pregunta/sí, rechazo/repetición y respuesta ambigua sin consulta. La exactitud del micrófono físico y nombres propios debe verificarse con el usuario; no se promete reconocimiento perfecto.
