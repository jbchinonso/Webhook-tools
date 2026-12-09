package webhooks

import (
	"log/slog"

	"github.com/gin-gonic/gin"

	"gateway/webhook/internal/commons/jwt"
	"gateway/webhook/internal/database"
	"gateway/webhook/internal/modules/auth"
)

// Init wires both route surfaces for this module:
//   - management, versioned under /api/v1 (api)
//   - public capture, unversioned on the bare engine (router) — capture URLs
//     are handed to third-party systems and must stay stable regardless of
//     API version.
func Init(router *gin.Engine, api *gin.RouterGroup, db *database.DB, log *slog.Logger, issuer *jwt.Issuer) {
	repo := NewRepository(db.Primary)
	svc := NewService(repo, log)
	h := NewHandler(svc)

	// OptionalAuth at the group level: every management route gets a user
	// ID in context *if* a valid token is present, but nothing is blocked
	// by default — CreateEndpoint relies on this to tag an owner only when
	// logged in. ListEndpoints stacks RequireAuth on top of that, since
	// listing is the one route that must be logged in (see handler.go).
	webhooksGroup := api.Group("/webhooks", auth.OptionalAuth(issuer))
	{
		webhooksGroup.POST("/endpoints", h.CreateEndpoint)
		webhooksGroup.GET("/endpoints", auth.RequireAuth(issuer), h.ListEndpoints)
		webhooksGroup.GET("/endpoints/:id", h.GetEndpoint)
		webhooksGroup.GET("/endpoints/:id/events", h.ListEndpointEvents)
		webhooksGroup.GET("/endpoints/:id/events/stream", h.StreamEndpointEvents)
		webhooksGroup.POST("/endpoints/:id/destinations", h.CreateDestination)
		webhooksGroup.GET("/endpoints/:id/destinations", h.ListDestinations)
		webhooksGroup.GET("/events/:id", h.GetEvent)
		webhooksGroup.POST("/events/:id/replay", h.ReplayEvent)
		webhooksGroup.GET("/events/:id/deliveries", h.ListEventDeliveries)
	}

	router.Any("/hooks/:slug", h.Capture)
}
