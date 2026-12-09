package webhooks

import (
	"io"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	apperr "gateway/webhook/internal/commons/errors"
	"gateway/webhook/internal/commons/response"
	"gateway/webhook/internal/commons/validation"
	"gateway/webhook/internal/modules/auth"
)

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

func (h *Handler) CreateEndpoint(c *gin.Context) {
	var input CreateEndpointInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.FailWithDetails(c,
			apperr.NewService("webhooks", apperr.KindValidation, "validation.invalid_body", "invalid request body", err),
			map[string]any{"_": []string{"malformed JSON"}},
		)
		return
	}
	if details := validation.Validate(&input); details != nil {
		response.FailWithDetails(c,
			apperr.NewService("webhooks", apperr.KindValidation, "validation.failed", "validation failed", nil),
			toAnyMap(details),
		)
		return
	}

	var ownerID *uuid.UUID
	if userID, ok := auth.CurrentUserID(c); ok {
		ownerID = &userID
	}

	endpoint, err := h.svc.CreateEndpoint(c.Request.Context(), input, ownerID)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.Created(c, toEndpointResponse(endpoint))
}

// ListEndpoints always lists the caller's own endpoints — the route sits
// behind auth.RequireAuth (see init.go), so a user ID is guaranteed present.
func (h *Handler) ListEndpoints(c *gin.Context) {
	userID, _ := auth.CurrentUserID(c)
	endpoints, err := h.svc.ListEndpoints(c.Request.Context(), userID)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.OK(c, toEndpointResponses(endpoints))
}

func (h *Handler) GetEndpoint(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Fail(c, apperr.NewService("webhooks", apperr.KindValidation, "webhooks.invalid_endpoint_id", "invalid endpoint id", err))
		return
	}

	e, err := h.svc.GetEndpoint(c.Request.Context(), id)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.OK(c, toEndpointResponse(e))
}

func (h *Handler) ListEndpointEvents(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Fail(c, apperr.NewService("webhooks", apperr.KindValidation, "webhooks.invalid_endpoint_id", "invalid endpoint id", err))
		return
	}

	if _, err := h.svc.GetEndpoint(c.Request.Context(), id); err != nil {
		response.Fail(c, err)
		return
	}

	events, err := h.svc.ListEvents(c.Request.Context(), id)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.OK(c, toEventResponses(events))
}

// StreamEndpointEvents keeps the connection open and pushes each new Event
// captured for this endpoint as it happens (text/event-stream). History is
// not replayed here — the frontend fetches that once via ListEndpointEvents
// and this stream only adds what arrives after it connects.
func (h *Handler) StreamEndpointEvents(c *gin.Context) {
	endpointID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Fail(c, apperr.NewService("webhooks", apperr.KindValidation, "webhooks.invalid_endpoint_id", "invalid endpoint id", err))
		return
	}
	if _, err := h.svc.GetEndpoint(c.Request.Context(), endpointID); err != nil {
		response.Fail(c, err)
		return
	}

	events, unsubscribe := h.svc.SubscribeEvents(endpointID)
	defer unsubscribe()

	c.Writer.Header().Set("Content-Type", "text/event-stream")
	c.Writer.Header().Set("Cache-Control", "no-cache")
	c.Writer.Header().Set("Connection", "keep-alive")

	c.Stream(func(w io.Writer) bool {
		select {
		case <-c.Request.Context().Done():
			return false
		case e, ok := <-events:
			if !ok {
				return false
			}
			c.SSEvent("message", toEventResponse(&e))
			return true
		}
	})
}

func (h *Handler) CreateDestination(c *gin.Context) {
	endpointID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Fail(c, apperr.NewService("webhooks", apperr.KindValidation, "webhooks.invalid_endpoint_id", "invalid endpoint id", err))
		return
	}

	var input CreateDestinationInput
	if err := c.ShouldBindJSON(&input); err != nil {
		response.FailWithDetails(c,
			apperr.NewService("webhooks", apperr.KindValidation, "validation.invalid_body", "invalid request body", err),
			map[string]any{"_": []string{"malformed JSON"}},
		)
		return
	}
	if details := validation.Validate(&input); details != nil {
		response.FailWithDetails(c,
			apperr.NewService("webhooks", apperr.KindValidation, "validation.failed", "validation failed", nil),
			toAnyMap(details),
		)
		return
	}

	d, err := h.svc.CreateDestination(c.Request.Context(), endpointID, input)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.Created(c, toDestinationResponse(d))
}

func (h *Handler) ListDestinations(c *gin.Context) {
	endpointID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Fail(c, apperr.NewService("webhooks", apperr.KindValidation, "webhooks.invalid_endpoint_id", "invalid endpoint id", err))
		return
	}

	destinations, err := h.svc.ListDestinations(c.Request.Context(), endpointID)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.OK(c, toDestinationResponses(destinations))
}

func (h *Handler) GetEvent(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Fail(c, apperr.NewService("webhooks", apperr.KindValidation, "webhooks.invalid_event_id", "invalid event id", err))
		return
	}

	e, err := h.svc.GetEvent(c.Request.Context(), id)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.OK(c, toEventResponse(e))
}

func (h *Handler) ReplayEvent(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Fail(c, apperr.NewService("webhooks", apperr.KindValidation, "webhooks.invalid_event_id", "invalid event id", err))
		return
	}

	e, err := h.svc.ReplayEvent(c.Request.Context(), id)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.Created(c, toEventResponse(e))
}

func (h *Handler) ListEventDeliveries(c *gin.Context) {
	eventID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Fail(c, apperr.NewService("webhooks", apperr.KindValidation, "webhooks.invalid_event_id", "invalid event id", err))
		return
	}

	attempts, err := h.svc.ListDeliveries(c.Request.Context(), eventID)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.OK(c, toDeliveryAttemptResponses(attempts))
}

// Capture is the public inbound route third-party systems send webhooks to.
// It accepts any method and body and stores the delivery as-is.
func (h *Handler) Capture(c *gin.Context) {
	slug := c.Param("slug")

	body, err := io.ReadAll(c.Request.Body)
	if err != nil {
		response.Fail(c, apperr.NewService("webhooks", apperr.KindValidation, "webhooks.invalid_body", "could not read request body", err))
		return
	}

	_, err = h.svc.Capture(c.Request.Context(), slug, c.Request.Method, c.Request.Header, string(body), c.ClientIP())
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.NoContent(c)
}

func toAnyMap(e validation.Errors) map[string]any {
	out := make(map[string]any, len(e))
	for k, v := range e {
		out[k] = v
	}
	return out
}
