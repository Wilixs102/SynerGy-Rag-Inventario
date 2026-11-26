(function (root) {
  'use strict';
  function clasificar(texto) {
    const t = String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
    if (/^(cancelar|cancela|cancelalo|detente|parar|para)$/.test(t)) return 'cancelar';
    if (/^(no|no no|no esta bien|no es correcto|no consultes|repetir|quiero repetir|no repitamos)$/.test(t)) return 'no';
    if (/^(si|si si|si consulta|si consulta por favor|si que consulte|si consultar|si esta bien|si es correcto|esta bien|correcto|confirmo|consulta|consultar|adelante|si adelante|si por favor)$/.test(t)) return 'si';
    return 'desconocido';
  }
  function limpiarPregunta(texto) {
    // Conserva ñ y correos; elimina acentos vocálicos y puntuación añadida al dictar.
    return String(texto).replace(/[áéíóúüÁÉÍÓÚÜ]/g, c => ({á:'a',é:'e',í:'i',ó:'o',ú:'u',ü:'u',Á:'A',É:'E',Í:'I',Ó:'O',Ú:'U',Ü:'U'})[c])
      .replace(/[¿?¡!,;:]/g,' ').replace(/\.(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
  }
  const api = {clasificar, limpiarPregunta};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VozConfirmacion = api;
})(typeof window !== 'undefined' ? window : globalThis);
