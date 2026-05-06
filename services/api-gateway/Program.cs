using QuickEats.Gateway.Extensions;
using QuickEats.Gateway.Hubs;
using QuickEats.Gateway.Middleware;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using System.Text.Json;
using AspNetCoreRateLimit;

var builder = WebApplication.CreateBuilder(args);

//  Services 
builder.Services.AddGatewayJwt(builder.Configuration);
builder.Services.AddGatewayRateLimit(builder.Configuration);
builder.Services.AddGatewaySignalR(builder.Configuration); 
builder.Services.AddGatewayCors(builder.Configuration); 
builder.Services.AddGatewayHealthChecks(builder.Configuration);


builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

// Pipeline
var app = builder.Build();

app.UseMiddleware<ExceptionHandlingMiddleware>();
app.UseMiddleware<RequestLoggingMiddleware>();
app.UseIpRateLimiting();                      
app.UseCors(CorsExtensions.PolicyName);
app.UseAuthentication();
app.UseAuthorization();
app.UseMiddleware<JwtUserHeaderMiddleware>();

// Endpoints
app.MapHealthChecks("/health", new HealthCheckOptions
{
    ResponseWriter = async (context, report) =>
    {
        context.Response.ContentType = "application/json";
        var result = JsonSerializer.Serialize(new
        {
            status    = report.Status.ToString(),
            timestamp = DateTime.UtcNow,
            totalDuration = report.TotalDuration.TotalMilliseconds,
            checks    = report.Entries.Select(e => new
            {
                name     = e.Key,
                status   = e.Value.Status.ToString(),
                duration = e.Value.Duration.TotalMilliseconds
            })
        });
        await context.Response.WriteAsync(result);
    }
});

app.MapHub<TrackingHub>("/hubs/tracking");
app.MapReverseProxy();

app.Run();

public partial class Program { }