package auth

import (
	"github.com/gin-gonic/gin"

	"gateway/webhook/internal/commons/jwt"
	"gateway/webhook/internal/modules/users"
)

// Init wires the /auth routes onto api.
func Init(api *gin.RouterGroup, repo users.Repository, issuer *jwt.Issuer) {
	svc := NewService(repo, issuer)
	h := NewHandler(svc)

	authGroup := api.Group("/auth")
	{
		authGroup.POST("/register", h.Register)
		authGroup.POST("/login", h.Login)
		authGroup.POST("/logout", h.Logout)
		authGroup.GET("/me", RequireAuth(issuer), h.Me)
	}
}
