using StackExchange.Redis;

namespace QuickEats.Gateway.Extensions;

public static class SignalRExtensions
{
    public static IServiceCollection AddGatewaySignalR(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var redisConnString = Environment.GetEnvironmentVariable("Redis_ConnString")
            ?? configuration["Redis:ConnString"];

        var signalR = services.AddSignalR(options =>
        {
            options.EnableDetailedErrors =
                configuration["ASPNETCORE_ENVIRONMENT"] == "Development";
        });

        if (!string.IsNullOrEmpty(redisConnString))
        {
            signalR.AddStackExchangeRedis(redisConnString, options =>
            {
                options.Configuration.ChannelPrefix =
                    RedisChannel.Literal("quickeats");
            });
        }
        else
        {
            services.AddSignalR();
        }

        return services;
    }
}
