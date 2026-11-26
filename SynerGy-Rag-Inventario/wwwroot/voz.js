(function () {
  'use strict';
  const el = id => document.getElementById(id);
  const synth = window.speechSynthesis;
  let fase = 'listo', generacion = 0, grabador, stream, temporizador, reloj, subida;
  let disponible = false, buscando = false, resumen = '', voz, locucion;
  let saludoPendiente = !document.body?.classList.contains('sysito-embedded'), comprobando = false;
  let preguntaPendiente = '', alTerminarVoz = null, esperaEscucha;
  function cancelarConversacion() { preguntaPendiente = ''; detener(); }
  const compatible = () => window.isSecureContext && !!navigator.mediaDevices?.getUserMedia && !!window.MediaRecorder;
  let audioContext, analizador, muestras, tiempoGrabado = 0, ultimoTick = 0, ultimaVoz = 0, vozDetectada = 0;
  const grabando = () => ['escuchando','pausa-grabacion'].includes(fase);
  const hablando = () => ['hablando','pausa-voz'].includes(fase);
  const anexos = () => el('anexos').checked;
  const activo = () => ['permiso','escuchando','pausa-grabacion','transcribiendo'].includes(fase);
  function estado(nuevo, mensaje) {
    fase = nuevo; el('asistente-voz').dataset.estado = nuevo;
    el('voz-estado').textContent = mensaje;
    controles();
  }
  function controles() {
    el('voz-comprobar').disabled = comprobando || activo() || buscando || hablando();
    el('voz-grabar').disabled = anexos() || buscando || comprobando || !compatible() || ['permiso','transcribiendo'].includes(fase);
    el('voz-grabar-texto').textContent = grabando() ? 'Terminar de hablar' : 'Hablar con Sysito';
    el('voz-grabar').setAttribute('aria-pressed', String(grabando()));
    el('voz-confirmacion').hidden = !preguntaPendiente || anexos();
    el('voz-detener').disabled = !activo() && !hablando() && !preguntaPendiente;
    el('voz-pausa').disabled = !grabando() && !hablando();
    el('voz-pausa').textContent = fase.startsWith('pausa-') ? 'Continuar' : 'Pausar';
    el('voz-pausa').setAttribute('aria-pressed', String(fase.startsWith('pausa-')));
    el('voz-repetir').disabled = !resumen || !voz || anexos() || buscando || activo();
    el('voz-automatico').disabled = !voz || anexos();
    el('voz-elegida').disabled = !voz || activo() || hablando() || buscando;
    el('voz-microfono').disabled = activo() || buscando || hablando();
  }
  function liberar() {
    clearTimeout(temporizador); clearInterval(reloj);
    audioContext?.close().catch(()=>{}); audioContext = null; analizador = null;
    el('voz-nivel').value = 0;
    stream?.getTracks().forEach(t => t.stop()); stream = null;
  }
  function detener() {
    generacion++; clearTimeout(esperaEscucha); alTerminarVoz = null;
    if (grabador && grabador.state !== 'inactive') grabador.stop();
    grabador = null; liberar(); subida?.abort(); subida = null;
    synth?.cancel(); locucion = null;
    estado(buscando ? 'buscando' : 'listo', buscando ? 'Consultando el inventario…' : 'Listo para ayudarte.');
  }
  function pausar() {
    if (fase === 'escuchando') {
      grabador.pause(); stream?.getAudioTracks().forEach(t=>t.enabled=false);
      estado('pausa-grabacion','Grabación pausada. Pulsa Continuar o Terminar de hablar.');
    } else if (fase === 'pausa-grabacion') {
      stream?.getAudioTracks().forEach(t=>t.enabled=true); grabador.resume();
      ultimoTick = performance.now(); ultimaVoz = tiempoGrabado;
      estado('escuchando','Te escucho. Termina tu pregunta.');
    } else if (fase === 'hablando') {
      synth.pause(); estado('pausa-voz','Respuesta en pausa. Pulsa Continuar para escucharla.');
    } else if (fase === 'pausa-voz') {
      synth.resume(); estado('hablando','Respondiendo…');
    }
  }
  function voces() {
    const disponibles = (synth?.getVoices() || []).filter(v => v.localService && /^es([-_]|$)/i.test(v.lang));
    let preferida = '';
    try { preferida = localStorage.getItem('sysito-voz-preferida') || ''; } catch {}
    voz = disponibles.find(v=>v.name===preferida)
      || disponibles.find(v=>/raul|raúl/i.test(v.name))
      || disponibles.find(v=>/pablo/i.test(v.name))
      || disponibles.find(v=>/laura/i.test(v.name))
      || disponibles[disponibles.length - 1];
    const selector = el('voz-elegida');
    if (selector && typeof Option !== 'undefined') {
      selector.replaceChildren();
      disponibles.forEach(v=>selector.add(new Option(v.name + ' · ' + v.lang, v.name)));
      if (voz) selector.value = voz.name;
      selector.disabled = !disponibles.length || activo() || hablando() || buscando;
    }
    el('voz-salida-info').textContent = voz ? 'Voz local: ' + voz.name + '.'
      : 'No hay una voz local en español disponible. La respuesta seguirá apareciendo en texto; instala una voz española en Windows y vuelve a abrir el navegador.';
    controles();
  }
  function hablar(despues) {
    if (typeof despues === 'function') alTerminarVoz = despues;
    if (!voz || !resumen || anexos() || buscando || activo()) return;
    saludoPendiente = false;
    synth.cancel();
    const texto = new SpeechSynthesisUtterance(resumen); locucion = texto;
    texto.voice = voz; texto.lang = voz.lang; texto.rate = 0.96;
    texto.onstart = () => { if (locucion === texto) estado('hablando','Respondiendo…'); };
    texto.onend = () => { if (locucion === texto) { locucion = null; const continuar = alTerminarVoz; alTerminarVoz = null; estado(disponible ? 'listo' : 'error', disponible ? 'Puedes hacer otra pregunta.' : 'Pulsa Hablar con Sysito para volver a conectar con el servicio de voz.');
      if (continuar) { const turno = generacion; esperaEscucha = setTimeout(()=>{ if (turno === generacion && !document.hidden && !anexos()) continuar(); },600); }
    } };
    texto.onerror = () => { if (locucion === texto) { locucion = null; alTerminarVoz = null; estado('listo','No se pudo reproducir la voz. Pulsa Escuchar respuesta para reintentar.'); } };
    synth.speak(texto);
  }
  function decirYEscuchar(texto) {
    resumen = texto;
    estado('listo','Escucha a Sysito; después se activará el micrófono.');
    hablar(()=>grabar());
  }
  function procesarPregunta(texto) {
    if (!preguntaPendiente) {
      preguntaPendiente = texto;
      decirYEscuchar('Entendí: ' + texto + '. ¿Está bien? Di sí para consultar o no para repetir tu pregunta.');
      return;
    }
    confirmarPregunta(window.VozConfirmacion.clasificar(texto));
  }
  function confirmarPregunta(decision) {
    if (decision === 'si') {
      const pregunta = preguntaPendiente; preguntaPendiente = '';
      el('q').value = pregunta; el('q').setCustomValidity('');
      el('voz-automatico').checked = true;
      estado('listo','Pregunta confirmada. Consultando…');
      el('f').requestSubmit();
    } else if (decision === 'no') {
      preguntaPendiente = '';
      decirYEscuchar('De acuerdo. Repite tu pregunta cuando se active el micrófono.');
    } else if (decision === 'cancelar') {
      cancelarConversacion(); resumen = 'Consulta cancelada.'; hablar();
    } else {
      decirYEscuchar('No pude confirmar. ¿Consulto lo que te repetí? Di sí, no o cancelar.');
    }
  }
  async function listarMicrofonos() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const selector = el('voz-microfono'), seleccionado = selector.value;
    try {
      const dispositivos = (await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput');
      selector.replaceChildren(new Option('Predeterminado de Windows',''));
      dispositivos.forEach((d,i)=>selector.add(new Option(d.label || 'Micrófono '+(i+1),d.deviceId)));
      if ([...selector.options].some(o=>o.value===seleccionado)) selector.value=seleccionado;
    } catch { /* La captura puede funcionar aunque no se permita enumerar dispositivos. */ }
  }
  async function comprobar() {
    if (comprobando) return false;
    comprobando = true; controles();
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      comprobando = false; disponible = false;
      estado('error','Este navegador no permite grabar aquí. Abre el sistema en Edge o Chrome mediante localhost o HTTPS.'); return;
    }
    try {
      const r = await fetch('/api/voz/estado', {signal:AbortSignal.timeout(10000)});
      const datos = await r.json(); disponible = r.ok && datos.disponible === true;
      if (!activo() && !buscando && !hablando()) estado(disponible ? 'listo' : 'error', disponible ? 'Listo. Pulsa el micrófono y habla en español.' : 'El servicio de voz local está apagado. Inícialo y pulsa Comprobar voz.');
    } catch { disponible = false; if (!activo() && !buscando && !hablando()) estado('error','No pude conectar con el servicio de voz. Pulsa Hablar con Sysito para reintentar.'); }
    finally { comprobando = false; controles(); }
    return disponible;
  }
  async function grabar() {
    if (grabando()) { grabador?.stop(); return; }
    if (buscando || anexos() || activo() || comprobando) return;
    voces();
    if (!voz) { estado('error','Necesitas una voz local en español de Windows para confirmar por voz.'); return; }
    if (!disponible) {
      detener(); estado('listo','Conectando con el servicio de voz local…');
      if (!await comprobar()) return;
      if (buscando || anexos() || activo() || document.hidden) return;
    }
    detener(); const turno = ++generacion;
    el('voz-transcripcion').textContent = ''; resumen = ''; el('voz-respuesta').textContent = '';
    estado('permiso','Esperando permiso del micrófono…');
    try {
      const nuevoStream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1,...(el('voz-microfono').value ? {deviceId:{exact:el('voz-microfono').value}} : {})},video:false});
      if (turno !== generacion) { nuevoStream.getTracks().forEach(t=>t.stop()); return; }
      stream = nuevoStream; listarMicrofonos();
      // La medición permanece local; si Web Audio no está disponible se termina manualmente.
      try {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        await audioContext.resume();
        if (turno !== generacion) { liberar(); return; }
        analizador = audioContext.createAnalyser(); analizador.fftSize = 2048;
        audioContext.createMediaStreamSource(stream).connect(analizador);
        muestras = new Float32Array(analizador.fftSize);
      } catch { analizador = null; }

      const tipo = ['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, tipo ? {mimeType:tipo} : undefined); grabador = rec;
      let partes = [], bytes = 0;
      rec.ondataavailable = e => {
        if (turno !== generacion) return;
        bytes += e.data.size; partes.push(e.data);
        if (bytes > 4*1024*1024) { detener(); estado('error','La grabación es demasiado grande. Prueba una pregunta más corta.'); }
      };
      rec.onerror = () => { if (turno === generacion) { detener(); estado('error','El micrófono no pudo grabar. Vuelve a intentarlo.'); } };
      rec.onstop = async () => {
        if (turno !== generacion) return;
        liberar(); grabador = null;
        const audio = new Blob(partes,{type:rec.mimeType}); partes = [];
        if (!audio.size) { estado('error','No se grabó audio. Vuelve a intentarlo.'); return; }
        estado('transcribiendo','Entendiendo lo que dijiste en esta computadora…');
        const inicioTranscripcion = performance.now();
        const abort = new AbortController(); subida = abort;
        const timeout = setTimeout(()=>abort.abort(),95000);
        try {
          const r = await fetch('/api/voz/transcribir',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:audio,signal:abort.signal});
          const datos = await r.json();
          if (turno !== generacion) return;
          if (!r.ok || typeof datos.texto !== 'string' || !datos.texto.trim()) throw new Error(datos.mensaje || 'No pude transcribir la grabación.');
          el('voz-tiempo').textContent = 'Reconocimiento: ' + ((performance.now()-inicioTranscripcion)/1000).toFixed(1) + ' s';
          estado('listo','Voz recibida.');
          procesarPregunta(window.VozConfirmacion.limpiarPregunta(datos.texto));
        } catch (e) {
          if (turno === generacion) estado('error',e.name === 'AbortError' ? 'Se agotó el tiempo de transcripción. Prueba una frase más corta.' : e.message);
        } finally { clearTimeout(timeout); if (subida === abort) subida = null; }
      };
      rec.start(250); ultimoTick = performance.now(); tiempoGrabado = 0; ultimaVoz = 0; vozDetectada = 0;
      estado('escuchando', preguntaPendiente ? 'Te escucho: di sí, no o cancelar.' : 'Te escucho. Haz tu pregunta y espera a que Sysito la repita.');
      el('voz-transcripcion').textContent = '';
      el('voz-tiempo').textContent = '0 s / 28 s';
      reloj = setInterval(()=>{
        const ahora = performance.now(), delta = Math.min(ahora-ultimoTick,500); ultimoTick = ahora;
        if (rec.state !== 'recording') return;
        tiempoGrabado += delta;
        el('voz-tiempo').textContent = Math.floor(tiempoGrabado/1000)+' s / 28 s';
        if (analizador) {
          analizador.getFloatTimeDomainData(muestras);
          const rms = Math.sqrt(muestras.reduce((total,x)=>total+x*x,0)/muestras.length);
          el('voz-nivel').value = Math.min(100, rms*600);
          if (rms > 0.015) { ultimaVoz = tiempoGrabado; vozDetectada += delta; }
          if (el('voz-silencio').checked && vozDetectada >= (preguntaPendiente ? 100 : 300) && tiempoGrabado-ultimaVoz >= (preguntaPendiente ? 1400 : 2500)) { rec.stop(); return; }
          if (tiempoGrabado > 5000 && vozDetectada === 0) el('voz-estado').textContent = 'El volumen es bajo. Acércate al micrófono y comprueba la entrada de audio de Windows.';
        }
        if (tiempoGrabado >= (preguntaPendiente ? 10000 : 28000)) {
          if (analizador && vozDetectada === 0) { detener(); estado('listo','No escuché una respuesta. Pulsa Hablar con Sysito para continuar.'); }
          else rec.stop();
        }
      },100);
    } catch(e) {
      if (turno !== generacion) return;
      liberar(); estado('error', e.name === 'NotAllowedError' ? 'El micrófono no tiene permiso. Habilítalo en el navegador para este sitio y vuelve a intentar.' : 'No pude abrir el micrófono. Comprueba que esté conectado y disponible.');
    }
  }
  el('voz-elegida').addEventListener('change',()=>{
    try { localStorage.setItem('sysito-voz-preferida',el('voz-elegida').value); } catch {}
    voces();
  });
  el('voz-grabar').addEventListener('click',grabar);
  el('voz-confirmar').addEventListener('click', () => {
    if (!preguntaPendiente || anexos()) return;
    detener();
    confirmarPregunta('si');
  });
  el('voz-reformular').addEventListener('click', () => {
    if (!preguntaPendiente || anexos()) return;
    detener();
    confirmarPregunta('no');
  });
  el('voz-pausa').addEventListener('click',pausar);
  el('voz-detener').addEventListener('click',cancelarConversacion);
  el('voz-repetir').addEventListener('click',hablar);
  el('voz-comprobar').addEventListener('click',comprobar);
  el('voz-automatico').addEventListener('change',()=>{if(!el('voz-automatico').checked && fase==='hablando')detener();});
  el('anexos').addEventListener('change',()=>{
    cancelarConversacion();
    if(anexos()) { resumen=''; el('voz-respuesta').textContent='Respuesta oculta para anexos.'; el('voz-transcripcion').textContent=''; }
    controles();
  });
  el('nueva').addEventListener('click',()=>{cancelarConversacion();resumen='';el('voz-respuesta').textContent='';el('voz-transcripcion').textContent='';controles();});
  window.addEventListener('pagehide',cancelarConversacion);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelarConversacion();});
  document.addEventListener('synergy:busqueda-inicio',()=>{cancelarConversacion();buscando=true;resumen='';el('voz-respuesta').textContent='';estado('buscando','Consultando los datos. Un momento…');});
  document.addEventListener('synergy:personalidad', e => {
    cancelarConversacion(); saludoPendiente = false;
    resumen = e.detail.texto;
    el('voz-transcripcion').textContent = '';
    el('voz-respuesta').textContent = resumen;
    estado('listo', 'Sysito está contigo.');
    if (el('voz-automatico').checked) hablar();
  });
  document.addEventListener('synergy:respuesta',e=>{
    buscando=false;
    if (anexos()) { detener(); return; }
    resumen=window.VozResumen.resumir(e.detail);el('voz-respuesta').textContent=resumen;
    estado(e.detail.error ? 'error':'listo',e.detail.error ? 'No se pudo completar la consulta.' : 'Respuesta lista.');
    if(el('voz-automatico').checked)hablar();
  });
  resumen = saludoPendiente ? window.SysitoPersonalidad.saludo : '';
  el('voz-respuesta').textContent = resumen;
  function iniciarSaludo() {
    voces();
    if (saludoPendiente && voz && resumen === window.SysitoPersonalidad.saludo && !document.hidden && !anexos()) hablar();
  }
  synth?.addEventListener('voiceschanged', iniciarSaludo);
  iniciarSaludo(); comprobar(); listarMicrofonos();
})();
