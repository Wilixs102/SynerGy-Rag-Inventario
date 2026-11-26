using System.Globalization;
using System.Text;

namespace SynerGy.RAG.Application.UseCases;

public static class ReporteInventarioCsv
{
    public static byte[] Crear(IReadOnlyList<Dictionary<string, object?>> filas)
    {
        string[] columnas = ["IdEquipo", "NombreCategoria", "NombreMarca", "NombreModelo", "Serie", "Descripcion", "IdEstadoAsignacion", "ResponsableActual", "FechaAsignacion"];
        var sb = new StringBuilder();
        sb.AppendLine(string.Join(";", columnas));
        foreach (var fila in filas)
            sb.AppendLine(string.Join(";", columnas.Select(c => Celda(fila.GetValueOrDefault(c)))));
        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }
    public static string Celda(object? valor)
    {
        var texto = valor is DateTime fecha ? fecha.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture)
            : Convert.ToString(valor, CultureInfo.InvariantCulture) ?? "";
        if (texto.TrimStart().StartsWith('=') || texto.TrimStart().StartsWith('+') || texto.TrimStart().StartsWith('-') || texto.TrimStart().StartsWith('@') || texto.StartsWith('\t') || texto.StartsWith('\r') || texto.StartsWith('\n')) texto = "'" + texto;
        return "\"" + texto.Replace("\"", "\"\"") + "\"";
    }
}
