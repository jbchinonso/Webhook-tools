package auth

import (
	"github.com/gin-gonic/gin"

	apperr "gateway/webhook/internal/commons/errors"
	"gateway/webhook/internal/commons/response"
	"gateway/webhook/internal/commons/validation"
)

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

func (h *Handler) Register(c *gin.Context) {
	var input RegisterInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.FailWithDetails(c,
			apperr.NewService("auth", apperr.KindValidation, "validation.invalid_body", "invalid request body", err),
			map[string]any{"_": []string{"malformed JSON"}},
		)
		return
	}
	if details := validation.Validate(&input); details != nil {
		response.FailWithDetails(c,
			apperr.NewService("auth", apperr.KindValidation, "validation.failed", "validation failed", nil),
			toAnyMap(details),
		)
		return
	}

	token, err := h.svc.Register(c.Request.Context(), input)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.Created(c, token)
}

func (h *Handler) Login(c *gin.Context) {
	var input LoginInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.FailWithDetails(c,
			apperr.NewService("auth", apperr.KindValidation, "validation.invalid_body", "invalid request body", err),
			map[string]any{"_": []string{"malformed JSON"}},
		)
		return
	}
	if details := validation.Validate(&input); details != nil {
		response.FailWithDetails(c,
			apperr.NewService("auth", apperr.KindValidation, "validation.failed", "validation failed", nil),
			toAnyMap(details),
		)
		return
	}

	token, err := h.svc.Login(c.Request.Context(), input)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.OK(c, token)
}

// Logout is a no-op: access tokens are stateless, so there is nothing to
// revoke server-side. The dashboard logs out by discarding its stored
// token; this endpoint exists only for API symmetry.
func (h *Handler) Logout(c *gin.Context) {
	response.NoContent(c)
}

func (h *Handler) Me(c *gin.Context) {
	userID, _ := CurrentUserID(c) // RequireAuth guarantees this is present
	u, err := h.svc.Me(c.Request.Context(), userID)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.OK(c, u)
}

func toAnyMap(e validation.Errors) map[string]any {
	out := make(map[string]any, len(e))
	for k, v := range e {
		out[k] = v
	}
	return out
}
