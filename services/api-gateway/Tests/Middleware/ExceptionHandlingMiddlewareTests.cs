using System.Net;
using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using QuickEats.Gateway.Middleware;

namespace QuickEats.Gateway.Tests.Middleware;

public class ExceptionHandlingMiddlewareTests
{
    private static DefaultHttpContext MakeContext()
    {
        var ctx = new DefaultHttpContext();
        ctx.Response.Body = new MemoryStream();
        ctx.Request.Path  = "/api/test";
        ctx.Request.Method = "GET";
        return ctx;
    }

    // ── Environnement Development ──────────────────────────────────────────

    [Fact]
    public async Task Dev_ShouldReturn500_WithExceptionMessage()
    {
        var env  = Mock.Of<IWebHostEnvironment>(e => e.EnvironmentName == "Development");
        var middleware = new ExceptionHandlingMiddleware(
            _ => throw new InvalidOperationException("Something broke"),
            NullLogger<ExceptionHandlingMiddleware>.Instance,
            env);

        var ctx = MakeContext();
        await middleware.InvokeAsync(ctx);

        ctx.Response.StatusCode.Should().Be((int)HttpStatusCode.InternalServerError);

        ctx.Response.Body.Seek(0, SeekOrigin.Begin);
        var body = await JsonSerializer.DeserializeAsync<JsonElement>(ctx.Response.Body);

        body.GetProperty("statusCode").GetInt32().Should().Be(500);
        body.GetProperty("error").GetString().Should().Be("INTERNAL_SERVER_ERROR");
        body.GetProperty("message").GetString().Should().Contain("Something broke");
        body.GetProperty("path").GetString().Should().Be("/api/test");
        body.TryGetProperty("timestamp", out _).Should().BeTrue();
    }

    // ── Environnement Production ───────────────────────────────────────────

    [Fact]
    public async Task Prod_ShouldReturn500_WithGenericMessage_NotStackTrace()
    {
        var env = Mock.Of<IWebHostEnvironment>(e => e.EnvironmentName == "Production");
        var middleware = new ExceptionHandlingMiddleware(
            _ => throw new InvalidOperationException("DB connection failed — secret info"),
            NullLogger<ExceptionHandlingMiddleware>.Instance,
            env);

        var ctx = MakeContext();
        await middleware.InvokeAsync(ctx);

        ctx.Response.Body.Seek(0, SeekOrigin.Begin);
        var body = await JsonSerializer.DeserializeAsync<JsonElement>(ctx.Response.Body);

        body.GetProperty("message").GetString()
            .Should().NotContain("DB connection failed")
            .And.Contain("unexpected error");
    }

    // ── Pas d'exception ───────────────────────────────────────────────────

    [Fact]
    public async Task ShouldPassThrough_WhenNoException()
    {
        var env = Mock.Of<IWebHostEnvironment>(e => e.EnvironmentName == "Development");
        var middleware = new ExceptionHandlingMiddleware(
            ctx => { ctx.Response.StatusCode = 200; return Task.CompletedTask; },
            NullLogger<ExceptionHandlingMiddleware>.Instance,
            env);

        var ctx = MakeContext();
        await middleware.InvokeAsync(ctx);

        ctx.Response.StatusCode.Should().Be(200);
    }

    // ── Content-Type ──────────────────────────────────────────────────────

    [Fact]
    public async Task ShouldSetJsonContentType_OnException()
    {
        var env = Mock.Of<IWebHostEnvironment>(e => e.EnvironmentName == "Production");
        var middleware = new ExceptionHandlingMiddleware(
            _ => throw new Exception("error"),
            NullLogger<ExceptionHandlingMiddleware>.Instance,
            env);

        var ctx = MakeContext();
        await middleware.InvokeAsync(ctx);

        ctx.Response.ContentType.Should().Be("application/json");
    }
}