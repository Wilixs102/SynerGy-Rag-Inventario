using Microsoft.AspNetCore.Mvc;
using System.Net;
using System.Text.Json;

namespace SynerGy_Rag_Inventario.Controllers;

[ApiController]
[Route("api/voz")]
public class VozController(IHttpClientFactory clients) : ControllerBase
{
    private const int MaxBytes = 4 * 1024 * 1024;

    [HttpGet("estado")]
    public async Task<IActionResult> Estado(CancellationToken token)
    {
        using var limite = CancellationTokenSource.CreateLinkedTokenSource(token);
        limite.CancelAfter(TimeSpan.FromSeconds(3));
        try
        {
            using var r = await clients.CreateClient("VozLocal").GetAsync("salud", limite.Token);
            if (!r.IsSuccessStatusCode) return Ok(new { disponible = false });
            return Ok(await r.Content.ReadFromJsonAsync<JsonElement>(limite.Token));
        }
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException)
        { return Ok(new { disponible = false }); }
    }

    [HttpPost("transcribir")]
    [RequestSizeLimit(MaxBytes)]
    public async Task<IActionResult> Transcribir(CancellationToken token)
    {
        if (Request.ContentType?.Split(';')[0] != "application/octet-stream")
            return StatusCode(415, new { mensaje = "Se requiere audio binario." });
        using var audio = new MemoryStream();
        var buffer = new byte[81920];
        int leidos;
        while ((leidos = await Request.Body.ReadAsync(buffer, token)) > 0)
        {
            if (audio.Length + leidos > MaxBytes)
                return StatusCode(413, new { mensaje = "La grabación supera 4 MB." });
            await audio.WriteAsync(buffer.AsMemory(0, leidos), token);
        }
        if (audio.Length == 0) return BadRequest(new { mensaje = "No se recibió audio." });
        using var content = new ByteArrayContent(audio.ToArray());
        content.Headers.ContentType = new("application/octet-stream");
        try
        {
            using var r = await clients.CreateClient("VozLocal").PostAsync("transcribir", content, token);
            if (!r.IsSuccessStatusCode)
            {
                var mensaje = r.StatusCode switch
                {
                    HttpStatusCode.UnprocessableEntity => "No detecté palabras. Acércate al micrófono y vuelve a intentar.",
                    HttpStatusCode.TooManyRequests => "El transcriptor está ocupado. Intenta de nuevo en unos segundos.",
                    HttpStatusCode.BadRequest => "Audio inválido o de más de 30 segundos. Vuelve a grabar.",
                    _ => "No se pudo transcribir el audio. Comprueba el servicio de voz local."
                };
                return StatusCode((int)r.StatusCode, new { mensaje });
            }
            return Ok(await r.Content.ReadFromJsonAsync<JsonElement>(token));
        }
        catch (OperationCanceledException) when (!token.IsCancellationRequested)
        { return StatusCode(504, new { mensaje = "La transcripción tardó demasiado. Prueba una frase más corta." }); }
        catch (HttpRequestException)
        { return StatusCode(503, new { mensaje = "El servicio de voz local no está encendido. Ejecuta scripts/iniciar-voz.ps1." }); }
    }
}
