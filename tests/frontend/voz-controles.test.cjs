const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'), fs=require('node:fs');
function setup(health=[true],transcripts=[]){
 const elements=new Map();
 const el=id=>{if(!elements.has(id))elements.set(id,{checked:false,dataset:{},value:0,events:{},setAttribute(){},addEventListener(n,f){this.events[n]=f},setCustomValidity(){},closest(){return {}},focus(){}});return elements.get(id)};
 let rec, stopped=false, tick, now=0, spoken, afterSpeech;
 let submits=0; el("f").requestSubmit=()=>submits++;
 const track={enabled:true,stop(){stopped=true}};
 class Recorder{static isTypeSupported(){return true} constructor(){rec=this;this.state='inactive'} start(){this.state='recording'} pause(){this.state='paused'} resume(){this.state='recording'} stop(){this.state='inactive';this.onstop?.()}}
 const synth={getVoices:()=>[{localService:true,lang:'es-ES'}],cancel(){},pause(){},resume(){},speak(t){spoken=t;t.onstart()},addEventListener(){}};
 const ctx={document:{getElementById:el,addEventListener(){}},window:{speechSynthesis:synth,isSecureContext:true,MediaRecorder:Recorder,VozConfirmacion:require("../../SynerGy-Rag-Inventario/wwwroot/voz-confirmacion.js"),SysitoPersonalidad:{saludo:'Hola'},addEventListener(){}},navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[track],getAudioTracks:()=>[track]})}},SpeechSynthesisUtterance:function(text){this.text=text},MediaRecorder:Recorder,fetch:async(url)=>({ok:true,json:async()=>url.includes("transcribir")?{texto:transcripts.shift()}:{disponible:health.length>1?health.shift():health[0]}}),AbortSignal,AbortController,Blob,Float32Array,performance:{now:()=>now},setTimeout:(f,ms)=>{if(ms===600)afterSpeech=f;return 1},clearTimeout(){},setInterval:f=>{tick=f;return 1},clearInterval(){}};
 vm.runInNewContext(fs.readFileSync('SynerGy-Rag-Inventario/wwwroot/voz.js','utf8'),ctx);
 return {el,spoken:()=>spoken.text,submits:()=>submits,finishSpeech:async()=>{spoken.onend();await afterSpeech?.();await new Promise(setImmediate);afterSpeech=null;},record:async()=>{rec.ondataavailable({data:new Blob(["audio"])});rec.state="inactive";await rec.onstop();},ready:()=>new Promise(setImmediate),click:id=>el(id).events.click(),rec:()=>rec,track,stopped:()=>stopped,tick:()=>{now+=100;tick()}};
}
test('pausa y continúa la respuesta hablada',async()=>{const h=setup();await h.ready();h.click('voz-pausa');assert.equal(h.el('asistente-voz').dataset.estado,'pausa-voz');h.click('voz-pausa');assert.equal(h.el('asistente-voz').dataset.estado,'hablando')});
test('pausa grabación, suspende tiempo, reanuda y cancela sin transcribir',async()=>{const h=setup();await h.ready();await h.click('voz-grabar');h.tick();const tiempo=h.el('voz-tiempo').textContent;h.click('voz-pausa');assert.equal(h.rec().state,'paused');assert.equal(h.track.enabled,false);h.tick();assert.equal(h.el('voz-tiempo').textContent,tiempo);h.click('voz-pausa');assert.equal(h.rec().state,'recording');assert.equal(h.track.enabled,true);h.click('voz-pausa');h.click('voz-detener');assert.equal(h.rec().state,'inactive');assert.equal(h.stopped(),true);assert.equal(h.el('asistente-voz').dataset.estado,'listo')});

test("permite reintentar después de servicio no disponible",async()=>{const h=setup([false,true]);await h.ready();assert.equal(h.el("voz-grabar").disabled,false);await h.click("voz-grabar");assert.equal(h.rec().state,"recording");h.click("voz-detener")});

test('pregunta, repetición oral y sí consultan la pregunta original una sola vez',async()=>{
 const h=setup([true],['Qué equipos tiene Alvaro Demo','Sí, consulta']);await h.ready();await h.click('voz-grabar');await h.record();
 assert.match(h.spoken(),/Que equipos tiene Alvaro Demo/);assert.equal(h.submits(),0);assert.equal(h.el('voz-transcripcion').textContent,'');
 await h.finishSpeech();assert.equal(h.rec().state,'recording');await h.record();assert.equal(h.submits(),1);assert.equal(h.el('q').value,'Que equipos tiene Alvaro Demo');
});
test('el botón de confirmación detiene el micrófono y envía la pregunta una sola vez', async () => {
 const h = setup([true], ['Cuántas laptops hay']);
 await h.ready();
 assert.equal(h.el('voz-confirmacion').hidden, true);
 await h.click('voz-grabar');
 await h.record();
 assert.equal(h.el('voz-confirmacion').hidden, false);
 await h.finishSpeech();
 assert.equal(h.rec().state, 'recording');
 h.click('voz-confirmar');
 h.click('voz-confirmar');
 assert.equal(h.rec().state, 'inactive');
 assert.equal(h.el('voz-confirmacion').hidden, true);
 assert.equal(h.el('q').value, 'Cuantas laptops hay');
 assert.equal(h.submits(), 1);
});
test('no y respuesta ambigua nunca ejecutan una consulta',async()=>{
 const h=setup([true],['Equipos de Ana','tal vez','No','Cuántos mouses hay']);await h.ready();await h.click('voz-grabar');await h.record();
 await h.finishSpeech();await h.record();assert.match(h.spoken(),/No pude confirmar/);assert.equal(h.submits(),0);
 await h.finishSpeech();await h.record();assert.match(h.spoken(),/Repite tu pregunta/);
 await h.finishSpeech();await h.record();assert.match(h.spoken(),/Cuantos mouses hay/);assert.equal(h.submits(),0);
});
test('una negación dentro de una frase no se interpreta como autorización',()=>{
 const {clasificar}=require('../../SynerGy-Rag-Inventario/wwwroot/voz-confirmacion.js');
 for(const frase of ['sí pero no consultes','no sé','consulta los equipos','no, mejor sí']) assert.equal(clasificar(frase),'desconocido');
 assert.equal(clasificar('Cancelar.'),'cancelar');
});
