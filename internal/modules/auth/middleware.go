package auth

import (
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	apperr "gateway/webhook/internal/commons/errors"
	"gateway/webhook/internal/commons/jwt"
	"gateway/webhook/internal/commons/response"
)

const ctxUserID = "user_id"

// tryParse extracts and verifies the Bearer token on the request, if any.
// ok is false whenever there's no usable identity — missing header,
// malformed header, or a token that fails verification.
func tryParse(c *gin.Context, issuer *jwt.Issuer) (userID string, ok bool) {
	header := c.GetHeader("Authorization")
	if header == "" || !strings.HasPrefix(header, "Bearer ") {
		return "", false
	}
	raw := strings.TrimPrefix(header, "Bearer ")

	claims, err := issuer.Verify(raw)
	if err != nil {
		return "", false
	}
	return claims.UserID, true
}

// RequireAuth rejects the request unless it carries a valid access token.
func RequireAuth(issuer *jwt.Issuer) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID, ok := tryParse(c, issuer)
		if !ok {
			response.Fail(c, apperr.NewService("auth", apperr.KindUnauthorized, "auth.unauthenticated", "authentication required", nil))
			return
		}
		c.Set(ctxUserID, userID)
		c.Next()
	}
}

// OptionalAuth attaches the caller's identity to the context when a valid
// access token is present, but never rejects the request — used by routes
// that work for both anonymous and logged-in callers.
func OptionalAuth(issuer *jwt.Issuer) gin.HandlerFunc {
	return func(c *gin.Context) {
		if userID, ok := tryParse(c, issuer); ok {
			c.Set(ctxUserID, userID)
		}
		c.Next()
	}
}

// CurrentUserID returns the user ID placed by RequireAuth or OptionalAuth.
func CurrentUserID(c *gin.Context) (uuid.UUID, bool) {
	v, ok := c.Get(ctxUserID)
	if !ok {
		return uuid.Nil, false
	}
	s, ok := v.(string)
	if !ok {
		return uuid.Nil, false
	}
	id, err := uuid.Parse(s)
	if err != nil {
		return uuid.Nil, false
	}
	return id, true
}
