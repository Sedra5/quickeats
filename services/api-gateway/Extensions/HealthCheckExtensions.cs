namespace QuickEats.Gateway.Extensions;

public static class HealthCheckExtensions
{
    public static IServiceCollection AddGatewayHealthChecks(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var authServiceUrl = configuration["Services:AuthService"] ?? "http://auth-service:3001";
        var orderServiceUrl = configuration["Services:OrderService"] ?? "http://order-service:8080";
        var restaurantServiceUrl = configuration["Services:RestaurantService"] ?? "http://restaurant-service:5000";
        var kitchenServiceUrl = configuration["Services:KitchenService"] ?? "http://kitchen-service:3002";
        var deliveryServiceUrl = configuration["Services:DeliveryService"] ?? "http://delivery-service:3003";

        services
            .AddHealthChecks()
            .AddUrlGroup(new Uri($"{authServiceUrl}/health"), name: "auth-service", tags: new[] { "downstream" })
            .AddUrlGroup(new Uri($"{orderServiceUrl}/health"), name: "order-service", tags: new[] { "downstream" })
            .AddUrlGroup(new Uri($"{restaurantServiceUrl}/health"), name: "restaurant-service", tags: new[] { "downstream" })
            .AddUrlGroup(new Uri($"{kitchenServiceUrl}/health"), name: "kitchen-service", tags: new[] { "downstream" })
            .AddUrlGroup(new Uri($"{deliveryServiceUrl}/health"), name: "delivery-service", tags: new[] { "downstream" });

        return services;
    }
}