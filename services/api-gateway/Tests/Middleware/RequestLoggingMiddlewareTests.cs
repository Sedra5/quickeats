using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using Moq;
using QuickEats.Gateway.Middleware;

namespace QuickEats.Gateway.Tests.Middleware;

public class RequestLoggingMiddlewareTests
{
    [Fact]
    public async Task ShouldCallNext_AndLogRequest()
    {
        var logger     = new Mock<ILogger<RequestLoggingMiddleware>>();
        var nextCalled = false;

        var middleware = new RequestLoggingMiddleware(
            _ => { nextCalled = true; return Task.CompletedTask; },
            logger.Object);

        var ctx = new DefaultHttpContext();
        ctx.Request.Method = "GET";
        ctx.Request.Path   = "/health";
        ctx.Response.StatusCode = 200;

        await middleware.InvokeAsync(ctx);

        nextCalled.Should().BeTrue();

        // Vérifie qu'un log Information a été émis
        logger.Verify(
            l => l.Log(
                LogLevel.Information,
                It.IsAny<EventId>(),
                It.Is<It.IsAnyType>((v, _) => v.ToString()!.Contains("GET")),
                null,
                It.IsAny<Func<It.IsAnyType, Exception?, string>>()),
            Times.Once);
    }

    [Fact]
    public async Task ShouldLogAfterNext_NotBefore()
    {
        // Le log doit contenir le status code — qui n'est connu qu'après next()
        var logger   = new Mock<ILogger<RequestLoggingMiddleware>>();
        var logOrder = new List<string>();

        var middleware = new RequestLoggingMiddleware(
            ctx =>
            {
                logOrder.Add("next");
                ctx.Response.StatusCode = 201;
                return Task.CompletedTask;
            },
            logger.Object);

        logger.Setup(l => l.Log(
            It.IsAny<LogLevel>(),
            It.IsAny<EventId>(),
            It.IsAny<It.IsAnyType>(),
            It.IsAny<Exception?>(),
            It.IsAny<Func<It.IsAnyType, Exception?, string>>()))
            .Callback(() => logOrder.Add("log"));

        await middleware.InvokeAsync(new DefaultHttpContext());

        logOrder.Should().ContainInOrder("next", "log");
    }
}