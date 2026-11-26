(function (root) {
  'use strict';
  const key = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const valor = (fila, nombre) => fila[Object.keys(fila).find(k => key(k) === key(nombre))];
  const corto = s => String(s ?? '').replace(/[\r\n<>]/g, ' ').trim().slice(0, 100);
  function resumir(d) {
    if (!d) return '';
    if (d.cancelada) return 'La consulta fue cancelada.';
    if (d.error) return 'No pude completar la consulta. Revisa el mensaje en pantalla antes de intentarlo de nuevo.';
    if (d.requiereAclaracion) return d.candidatos?.length
      ? 'Necesito identificar al compañero. Hay varias coincidencias. Selecciona una en pantalla o vuelve a preguntar con el nombre completo.'
      : 'Necesito que aclares tu pregunta. Revisa la indicación en pantalla.';
    const filas = Array.isArray(d.filas) ? d.filas : [];
    if (!filas.length) return 'No encontré coincidencias para esta consulta. Puedes reformular la pregunta.';
    if (d.metodoGeneracion === 'busqueda_vectorial_actas')
      return `Encontré ${filas.length} actas relacionadas por significado. Puedes revisar su tipo, fecha y texto en pantalla. Son registros históricos; no confirman los equipos asignados actualmente.`;
    if (filas.every(f => typeof valor(f, 'total') === 'number')) {
      return filas.slice(0, 5).map(f => `${corto(valor(f,'tipo_equipo') || [valor(f,'NombreMarca'),valor(f,'NombreCategoria')].filter(Boolean).join(' ') || 'Total')}: ${valor(f,'total')}.`).join(' ') +
        (filas.length > 5 ? ' Hay más grupos en la tabla.' : '');
    }
    if (filas.every(f => valor(f,'IdEquipo') != null)) {
      const detalles = filas.slice(0, 3).map(f => {
        const cat = corto(valor(f,'NombreCategoria'));
        const tipo = key(cat) === 'computador' && /laptop/i.test(String(valor(f,'Descripcion'))) ? 'Laptop' : cat || 'Equipo';
        return [tipo, corto(valor(f,'NombreMarca')), corto(valor(f,'NombreModelo'))].filter(Boolean).join(', ');
      });
      return `${d.truncado ? 'La lista está limitada. Muestro' : 'La consulta devolvió'} ${filas.length} equipos. ` + detalles.join('. ') + '. ' +
        (filas.length > 3 ? 'El resto y todos los detalles están en pantalla.' : 'Los detalles están en pantalla.');
    }
    return `La consulta devolvió ${filas.length} filas de resultados. Revisa los valores y sus columnas en pantalla.`;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { resumir };
  else root.VozResumen = { resumir };
})(typeof window !== 'undefined' ? window : globalThis);
