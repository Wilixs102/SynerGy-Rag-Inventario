(function (root) {
  'use strict';
  const saludo = '¡Hola! Soy Sysito, tu asistente de inventario. ¿En qué puedo ayudarte hoy?';
  function responder(texto) {
    const pregunta = String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[¿?¡!.,;:]/g, '').replace(/\s+/g, ' ').trim()
      .replace(/^(hola sysito|hola|sysito)\s+/, '');
    if (/^(quien te (creo|crea|hizo|desarrollo|programo)|quien es tu (creador|creadora)|por quien fuiste cread[ao])$/.test(pregunta))
      return 'Soy Sysito, el asistente de inventario de SynerGy Technology. Puedo ayudarte con equipos, asignaciones y actas.';
    if (/^(hola|hola sysito|buenos dias|buenas tardes|buenas noches|saludame)$/.test(pregunta)) return saludo;
    if (/^(quien eres|como te llamas|cual es tu nombre)$/.test(pregunta)) return saludo;
    if (/^(que (puedes hacer|haces)|como me puedes ayudar)$/.test(pregunta))
      return 'Puedo ayudarte a consultar equipos, marcas, modelos, asignaciones y totales del inventario, y buscar actas. Puedes hablar conmigo o escribir tu pregunta.';
    return null;
  }
  const api = { saludo, responder };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SysitoPersonalidad = api;
})(typeof window !== 'undefined' ? window : globalThis);
