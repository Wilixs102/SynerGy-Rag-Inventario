using System.Text.RegularExpressions;

namespace SynerGy.RAG.Application.UseCases;

// Only known literals enter SQL. Unknown filters are left to the existing pipeline.
public static class ConsultasPorMarca
{
    private static readonly (string Patron, string Sql)[] Marcas = [
        (@"\b(?:lenovo|lenovos|levono|levonos)\b", "NombreMarca COLLATE Latin1_General_100_CI_AI = N'LENOVO'"),
        (@"\b(?:hp|hewlett packard|hewlett-packard)\b", "NombreMarca COLLATE Latin1_General_100_CI_AI IN (N'HP', N'HEWLETT PACKARD', N'HEWLETT-PACKARD')"),
        (@"\bdell\b", "NombreMarca COLLATE Latin1_General_100_CI_AI = N'DELL'"),
        (@"\bacer\b", "NombreMarca COLLATE Latin1_General_100_CI_AI = N'ACER'"),
        (@"\basus\b", "NombreMarca COLLATE Latin1_General_100_CI_AI = N'ASUS'"),
        (@"\blogitech\b", "NombreMarca COLLATE Latin1_General_100_CI_AI = N'LOGITECH'")
    ];
    public static bool EsMarca(string texto) => Marcas.Any(m => Regex.IsMatch(ConocimientoDominio.Normalizar(texto).Trim(), "^(?:" + m.Patron + ")$"));
    public static ConsultaValidada? Crear(string pregunta, bool exportar = false)
    {
        var texto = ConocimientoDominio.Normalizar(pregunta);
        var marcas = Marcas.Where(m => Regex.IsMatch(texto, m.Patron)).ToArray();
        if (marcas.Length == 0 && !Regex.IsMatch(texto, @"\b(?:reporte|informe)\b")) return null;
        foreach (var marca in marcas) texto = Regex.Replace(texto, marca.Patron, " ");
        var tipos = ConsultasInventario.Reconocer(texto);
        foreach (var tipo in tipos) texto = Regex.Replace(texto, tipo.Patron, " ");
        var otros = new List<string>();
        foreach (var (patron, categoria) in new[] { (@"\bmonitores?\b", "MONITOR"), (@"\bteclados?\b", "TECLADO"), (@"\bimpresoras?\b", "IMPRESORA") })
        {
            if (!Regex.IsMatch(texto, patron)) continue;
            otros.Add($"NombreCategoria COLLATE Latin1_General_100_CI_AI = N'{categoria}'");
            texto = Regex.Replace(texto, patron, " ");
        }
        // Asking who owns equipment is a requested column, not a filter for assigned-only.
        texto = Regex.Replace(texto, @"\ba\s*quien(?:es)?\s+(?:(?:esta|estan|se encuentra|se encuentran)\s+)?asignad[oa]s?\b", " ");
        var asignados = Regex.IsMatch(texto, @"\basignad[oa]s?\b");
        var disponibles = Regex.IsMatch(texto, @"\bdisponibles?\b");
        if (asignados && disponibles) return null;
        var conteo = Regex.IsMatch(texto, @"\b(?:cuantos|cuantas|cantidad|total)\b");
        var permitidas = new HashSet<string>(("reporte informe listado lista detalle detalles todos todas todo equipos equipo dispositivos activos laptops me dame dar entregame entrega de del la el los las las y o con su sus marca marcas modelo modelos serie series descripcion responsable responsables custodio custodios asignacion asignaciones actuales actual hay que estan esta en a quien quienes quiero necesito ver mostrar muestra muestrame por favor puedes ayudame buscar busca buscame cuantos cuantas cantidad total asignado asignados asignada asignadas disponible disponibles tambien un una se cada companero companeros colaborador colaboradores" ).Split(' '));
        if (Regex.Matches(texto, @"[\p{L}\d@]+").Any(m => !permitidas.Contains(m.Value))) return null;
        var filtros = new List<string>();
        if (marcas.Length > 0) filtros.Add("(" + string.Join(" OR ", marcas.Select(m=>m.Sql)) + ")");
        var categorias = tipos.Select(t=>t.Predicado).Concat(otros).ToArray();
        if (categorias.Length > 0) filtros.Add("(" + string.Join(" OR ", categorias) + ")");
        if (asignados || disponibles) filtros.Add("IdEstadoAsignacion = " + (asignados ? "2" : "1"));
        var where = filtros.Count > 0 ? " WHERE " + string.Join(" AND ", filtros) : "";
        if (conteo && !exportar)
            return new("SELECT NombreMarca, NombreCategoria, COUNT(DISTINCT IdEquipo) AS total FROM dbo.VistaEquipo" + where + " GROUP BY NombreMarca, NombreCategoria ORDER BY NombreMarca, NombreCategoria", "Totales por marca y categoría; los kits de teclado y mouse siguen la regla del inventario.");
        return new($"SELECT TOP ({(exportar ? 100001 : 101)}) IdEquipo, NombreCategoria, NombreMarca, NombreModelo, Serie, Descripcion, IdEstadoAsignacion, CASE WHEN IdEstadoAsignacion = 2 THEN usuario_custodio_activo ELSE NULL END AS ResponsableActual, FechaAsignacion FROM dbo.VistaEquipo" + where + " ORDER BY NombreMarca, NombreCategoria, IdEquipo",
            "Detalle por marca y tipo. ResponsableActual muestra el usuario del custodio únicamente cuando el equipo está asignado (estado 2); vacío no implica que esté disponible. El reporte descarga el detalle completo de los filtros seleccionados.");
    }
}
