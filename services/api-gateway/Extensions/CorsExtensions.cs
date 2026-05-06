namespace QuickEats.Gateway.Extensions;

public static class CorsExtensions
{
    public const string PolicyName = "GatewayCors";

    public static IServiceCollection AddGatewayCors(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var allowedOrigins = (
            Environment.GetEnvironmentVariable("ALLOWED_ORIGINS")
            ?? configuration["CORS_ORIGINS"]
            ?? "http://localhost:3000"
        ).Split(',', StringSplitOptions.RemoveEmptyEntries);

        services.AddCors(options =>
        {
            options.AddPolicy(PolicyName, policy =>
            {
                policy.WithOrigins(allowedOrigins)
                      .AllowAnyMethod()
                      .AllowAnyHeader()
                      .AllowCredentials();
            });
        });

        return services;
    }
}
