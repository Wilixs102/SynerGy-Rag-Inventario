const test=require('node:test');
const assert=require('node:assert/strict');
const {limpiarPregunta}=require('../../SynerGy-Rag-Inventario/wwwroot/voz-confirmacion.js');
test('dictado sin tildes ni comas conserva nombres y correos',()=>{
 assert.equal(limpiarPregunta('¿Qué equipos tiene Álvaro, Démó?'),'Que equipos tiene Alvaro Demo');
 assert.equal(limpiarPregunta('Equipos de José Muñoz.'),'Equipos de Jose Muñoz');
 assert.equal(limpiarPregunta('Equipos de ana.perez@example.test.'),'Equipos de ana.perez@example.test');
});
