using Microsoft.AspNetCore.Mvc;
using SynerGy.RAG.Application.Interfaces;
using SynerGy.RAG.Application.UseCases;

namespace SynerGy_Rag_Inventario.Controllers;

[ApiController]
[Route("api/reportes/inventario")]
public class ReportesController(ISqlQueryService sql, ISqlValidator validator) : ControllerBase
{
    public record Solicitud(string Pregunta);
    [HttpPost]
    public async Task<IActionResult> Descargar([FromBody] Solicitud solicitud, CancellationToken token)
    {
        if (string.IsNullOrWhiteSpace(solicitud.Pregunta) || solicitud.Pregunta.Length > 3000)
            return BadRequest(new { mensaje = "Indica una pregunta de inventario de hasta 3000 caracteres." });
        var consulta = ConsultasPorMarca.Crear(solicitud.Pregunta, exportar: true);
        if (consulta is null || DetectarCustodio.Extraer(solicitud.Pregunta) is not null || validator.Validar(consulta.Sql) is not null)
            return BadRequest(new { mensaje = "Usa un reporte por marca y tipo, por ejemplo: reporte de laptops Lenovo y HP con sus responsables." });
        try
        {
            var filas = await sql.ConsultarReporteAsync(consulta.Sql, token);
            if (filas.Count > 100000)
                return StatusCode(413, new { mensaje = "El reporte supera 100000 filas. Filtra por marca o tipo; no se descargó un archivo incompleto." });
            return File(ReporteInventarioCsv.Crear(filas), "text/csv; charset=utf-8", "Inventario_" + DateTime.UtcNow.ToString("yyyyMMdd_HHmmss") + ".csv");
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        { return StatusCode(503, new { mensaje = "No se pudo generar el reporte. Comprueba la conexión con el inventario y vuelve a intentar." }); }
    }
}
