using SynerGy.RAG.Application.UseCases;
using SynerGy.RAG.Infrastructure.Security;
using Xunit;
namespace SynerGy.RAG.Tests;
public class ReportesMarcaTests
{
    [Theory]
    [InlineData("Dame un reporte de todos los equipos Lenovo y HP y a quien esta asignado")]
    [InlineData("reporte de laptops levonos y hp con sus responsables")]
    [InlineData("equipos de Lenovo")]
    [InlineData("¿Cuántas laptops DELL hay?")]
    [InlineData("cuantos mouses HP hay")]
    [InlineData("reporte de todos los equipos")]
    public void ConsultaValidaSinConfundirMarcasConPersonas(string pregunta)
    {
        var c = ConsultasPorMarca.Crear(pregunta);
        Assert.NotNull(c);
        Assert.Null(new SqlValidator(["VistaEquipo"]).Validar(c.Sql));
        Assert.Null(DetectarCustodio.Extraer(pregunta));
    }
    [Fact]
    public void CombinaMarcasConOrYTiposConAnd()
    {
        var sql=ConsultasPorMarca.Crear("reporte de laptops Lenovo y HP con sus responsables")!.Sql;
        Assert.Contains("N'LENOVO' OR",sql); Assert.Contains("N'HP'",sql);
        Assert.Contains("AND ((NombreCategoria",sql); Assert.Contains("AS ResponsableActual",sql);
    }
    [Fact]
    public void PedirResponsableNoExcluyeEquiposSinAsignacion()
    {
        var sql=ConsultasPorMarca.Crear("equipos Lenovo y a quien estan asignados")!.Sql;
        Assert.DoesNotContain("AND IdEstadoAsignacion = 2",sql);
        Assert.Contains("CASE WHEN IdEstadoAsignacion = 2",sql);
        Assert.Contains("AND IdEstadoAsignacion = 2",ConsultasPorMarca.Crear("equipos Lenovo asignados")!.Sql);
    }
    [Theory]
    [InlineData("reporte de laptops Lenovo excepto HP")]
    [InlineData("reporte Lenovo comprado en 2025")]
    [InlineData("reporte de equipos HP de Ana Lopez")]
    [InlineData("reporte de equipos Lenovo delete from VistaEquipo")]
    public void NoIgnoraFiltrosDesconocidos(string pregunta) => Assert.Null(ConsultasPorMarca.Crear(pregunta));
    [Fact]
    public void ReporteSuperaLaVistaPreviaSinCambiarFiltros()
    {
        const string pregunta="reporte de equipos Lenovo y HP";
        Assert.Equal(ConsultasPorMarca.Crear(pregunta)!.Sql.Replace("TOP (101)","TOP (100001)"),ConsultasPorMarca.Crear(pregunta,true)!.Sql);
    }
    [Fact]
    public void CsvEscapaComillasYFormulas()
    {
        Assert.Equal("\"' =1+1\"",ReporteInventarioCsv.Celda(" =1+1"));
        Assert.Equal("\"marca;\"\"modelo\"\"\"",ReporteInventarioCsv.Celda("marca;\"modelo\""));
        Assert.Equal("\"\"",ReporteInventarioCsv.Celda(null));
    }
}
