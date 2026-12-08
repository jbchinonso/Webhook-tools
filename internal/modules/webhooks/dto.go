package webhooks

import (
	"encoding/json"
	"time"
)

// CreateEndpointInput is the input to POST /webhooks/endpoints. Slug is not
// client-supplied — the service generates a unique one (see service.go).
type CreateEndpointInput struct {
	Name   string `json:"name"   validate:"required,min=2,max=120"`
	Secret string `json:"secret" validate:"omitempty,min=16,max=200"`
}

// EndpointResponse is the outward-facing shape of an Endpoint.
type EndpointResponse struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Slug      string    `json:"slug"`
	Status    string    `json:"status"`
	OwnerID   *string   `json:"owner_id,omitempty"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func toEndpointResponse(e *Endpoint) EndpointResponse {
	resp := EndpointResponse{
		ID:        e.ID.String(),
		Name:      e.Name,
		Slug:      e.Slug,
		Status:    e.Status,
		CreatedAt: e.CreatedAt,
		UpdatedAt: e.UpdatedAt,
	}
	if e.OwnerID != nil {
		ownerID := e.OwnerID.String()
		resp.OwnerID = &ownerID
	}
	return resp
}

func toEndpointResponses(endpoints []Endpoint) []EndpointResponse {
	out := make([]EndpointResponse, len(endpoints))
	for i, e := range endpoints {
		out[i] = toEndpointResponse(&e)
	}
	return out
}

// EventResponse is the outward-facing shape of a captured Event.
type EventResponse struct {
	ID         string          `json:"id"`
	EndpointID string          `json:"endpoint_id"`
	Method     string          `json:"method"`
	Headers    json.RawMessage `json:"headers"`
	Body       string          `json:"body"`
	SourceIP   string          `json:"source_ip"`
	ReceivedAt time.Time       `json:"received_at"`
}

func toEventResponse(e *Event) EventResponse {
	return EventResponse{
		ID:         e.ID.String(),
		EndpointID: e.EndpointID.String(),
		Method:     e.Method,
		Headers:    json.RawMessage(e.Headers),
		Body:       e.Body,
		SourceIP:   e.SourceIP,
		ReceivedAt: e.ReceivedAt,
	}
}

func toEventResponses(events []Event) []EventResponse {
	out := make([]EventResponse, len(events))
	for i, e := range events {
		out[i] = toEventResponse(&e)
	}
	return out
}

// CreateDestinationInput is the input to POST /webhooks/endpoints/:id/destinations.
type CreateDestinationInput struct {
	TargetURL string `json:"target_url" validate:"required,url"`
	Secret    string `json:"secret"     validate:"omitempty,min=16,max=200"`
}

// DestinationResponse is the outward-facing shape of a Destination.
type DestinationResponse struct {
	ID         string    `json:"id"`
	EndpointID string    `json:"endpoint_id"`
	TargetURL  string    `json:"target_url"`
	Status     string    `json:"status"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

func toDestinationResponse(d *Destination) DestinationResponse {
	return DestinationResponse{
		ID:         d.ID.String(),
		EndpointID: d.EndpointID.String(),
		TargetURL:  d.TargetURL,
		Status:     d.Status,
		CreatedAt:  d.CreatedAt,
		UpdatedAt:  d.UpdatedAt,
	}
}

func toDestinationResponses(destinations []Destination) []DestinationResponse {
	out := make([]DestinationResponse, len(destinations))
	for i, d := range destinations {
		out[i] = toDestinationResponse(&d)
	}
	return out
}

// DeliveryAttemptResponse is the outward-facing shape of a DeliveryAttempt.
type DeliveryAttemptResponse struct {
	ID             string    `json:"id"`
	EventID        string    `json:"event_id"`
	DestinationID  string    `json:"destination_id"`
	AttemptNumber  int       `json:"attempt_number"`
	Status         string    `json:"status"`
	ResponseStatus *int      `json:"response_status,omitempty"`
	Error          string    `json:"error,omitempty"`
	AttemptedAt    time.Time `json:"attempted_at"`
}

func toDeliveryAttemptResponse(a *DeliveryAttempt) DeliveryAttemptResponse {
	return DeliveryAttemptResponse{
		ID:             a.ID.String(),
		EventID:        a.EventID.String(),
		DestinationID:  a.DestinationID.String(),
		AttemptNumber:  a.AttemptNumber,
		Status:         a.Status,
		ResponseStatus: a.ResponseStatus,
		Error:          a.Error,
		AttemptedAt:    a.AttemptedAt,
	}
}

func toDeliveryAttemptResponses(attempts []DeliveryAttempt) []DeliveryAttemptResponse {
	out := make([]DeliveryAttemptResponse, len(attempts))
	for i, a := range attempts {
		out[i] = toDeliveryAttemptResponse(&a)
	}
	return out
}
