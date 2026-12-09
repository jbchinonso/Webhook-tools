package webhooks

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"

	apperr "gateway/webhook/internal/commons/errors"
)

type Service struct {
	repo       Repository
	log        *slog.Logger
	httpClient *http.Client
	broker     *eventBroker
}

func NewService(repo Repository, log *slog.Logger) *Service {
	return &Service{
		repo:       repo,
		log:        log,
		httpClient: &http.Client{Timeout: 10 * time.Second},
		broker:     newEventBroker(),
	}
}

// SubscribeEvents registers a live listener for events captured against
// endpointID — the backing call for the SSE stream in handler.go. Callers
// must invoke the returned unsubscribe func exactly once (defer it).
func (s *Service) SubscribeEvents(endpointID uuid.UUID) (<-chan Event, func()) {
	return s.broker.subscribe(endpointID)
}

// maxSlugAttempts bounds how many times CreateEndpoint will generate a fresh
// slug and retry after a collision, before giving up.
const maxSlugAttempts = 5

func (s *Service) CreateEndpoint(ctx context.Context, in CreateEndpointInput, ownerID *uuid.UUID) (*Endpoint, error) {
	for attempt := 0; attempt < maxSlugAttempts; attempt++ {
		slug, err := generateSlug()
		if err != nil {
			return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.generate_slug_failed", "could not generate slug", err)
		}

		e := &Endpoint{
			ID:      uuid.New(),
			Name:    strings.TrimSpace(in.Name),
			Slug:    slug,
			Secret:  in.Secret,
			Status:  EndpointStatusActive,
			OwnerID: ownerID,
		}
		err = s.repo.CreateEndpoint(ctx, e)
		if err == nil {
			return e, nil
		}
		if isUniqueViolation(err) {
			continue // slug collided; generate a new one and try again
		}
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.create_endpoint_failed", "could not create endpoint", err)
	}
	return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.create_endpoint_failed", "could not generate a unique slug", nil)
}

// generateSlug returns a random, URL-safe, lowercase hex string used as the
// endpoint's public path segment (see init.go's /hooks/:slug route).
func generateSlug() (string, error) {
	b := make([]byte, 8)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func (s *Service) ListEndpoints(ctx context.Context, ownerID uuid.UUID) ([]Endpoint, error) {
	endpoints, err := s.repo.ListEndpointsByOwner(ctx, ownerID)
	if err != nil {
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.list_endpoints_failed", "could not list endpoints", err)
	}
	return endpoints, nil
}

func (s *Service) GetEndpoint(ctx context.Context, id uuid.UUID) (*Endpoint, error) {
	e, err := s.repo.FindEndpointByID(ctx, id)
	if err != nil {
		if isNotFound(err) {
			return nil, apperr.NewService("webhooks", apperr.KindNotFound, "webhooks.endpoint_not_found", "endpoint not found", err)
		}
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.lookup_endpoint_failed", "could not load endpoint", err)
	}
	return e, nil
}

// Capture persists one inbound delivery against the endpoint identified by
// slug, then fans it out to the endpoint's active destinations in the
// background (see forwardAsync) — the caller gets the stored Event back
// immediately, without waiting on any outbound delivery.
//
// When the endpoint has a Secret configured, the request must carry a valid
// SignatureHeader (HMAC-SHA256 of the raw body, keyed by that secret) or the
// delivery is rejected and nothing is stored. Endpoints without a Secret
// accept any delivery unverified, same as before signature checks existed.
func (s *Service) Capture(ctx context.Context, slug, method string, headers http.Header, body, sourceIP string) (*Event, error) {
	endpoint, err := s.repo.FindEndpointBySlug(ctx, slug)
	if err != nil {
		if isNotFound(err) {
			return nil, apperr.NewService("webhooks", apperr.KindNotFound, "webhooks.endpoint_not_found", "endpoint not found", err)
		}
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.lookup_endpoint_failed", "could not load endpoint", err)
	}
	if endpoint.Status != EndpointStatusActive {
		return nil, apperr.NewService("webhooks", apperr.KindForbidden, "webhooks.endpoint_disabled", "endpoint is disabled", nil)
	}

	if endpoint.Secret != "" && !verifySignature(endpoint.Secret, []byte(body), headers.Get(SignatureHeader)) {
		return nil, apperr.NewService("webhooks", apperr.KindUnauthorized, "webhooks.invalid_signature", "invalid webhook signature", nil)
	}

	headerJSON, err := json.Marshal(headers)
	if err != nil {
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.encode_headers_failed", "could not encode headers", err)
	}

	e := &Event{
		ID:         uuid.New(),
		EndpointID: endpoint.ID,
		Method:     method,
		Headers:    headerJSON,
		Body:       body,
		SourceIP:   sourceIP,
		ReceivedAt: time.Now().UTC(),
	}
	if err := s.repo.CreateEvent(ctx, e); err != nil {
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.capture_failed", "could not capture event", err)
	}
	s.forwardAsync(endpoint.ID, e)
	s.broker.publish(endpoint.ID, *e)
	return e, nil
}

func (s *Service) ListEvents(ctx context.Context, endpointID uuid.UUID) ([]Event, error) {
	events, err := s.repo.ListEventsByEndpoint(ctx, endpointID)
	if err != nil {
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.list_events_failed", "could not list events", err)
	}
	return events, nil
}

func (s *Service) GetEvent(ctx context.Context, id uuid.UUID) (*Event, error) {
	e, err := s.repo.FindEventByID(ctx, id)
	if err != nil {
		if isNotFound(err) {
			return nil, apperr.NewService("webhooks", apperr.KindNotFound, "webhooks.event_not_found", "event not found", err)
		}
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.lookup_event_failed", "could not load event", err)
	}
	return e, nil
}

// ReplayEvent resends a previously captured Event, as if its endpoint had
// received it again: it copies the original method/headers/body into a new
// Event row against the same endpoint, and forwards that new Event to the
// endpoint's active destinations exactly like Capture does — useful as "my
// destination was down, retry delivery." Unlike Capture, it does not check
// the endpoint's Secret — replay is triggered through the management API by
// whoever already has access to it, not by an external, unauthenticated
// sender, so it replays data already trusted once rather than verifying new
// input. SourceIP is set to "replay" so it's distinguishable from a genuine
// delivery in the events list.
func (s *Service) ReplayEvent(ctx context.Context, id uuid.UUID) (*Event, error) {
	original, err := s.repo.FindEventByID(ctx, id)
	if err != nil {
		if isNotFound(err) {
			return nil, apperr.NewService("webhooks", apperr.KindNotFound, "webhooks.event_not_found", "event not found", err)
		}
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.lookup_event_failed", "could not load event", err)
	}

	endpoint, err := s.repo.FindEndpointByID(ctx, original.EndpointID)
	if err != nil {
		if isNotFound(err) {
			return nil, apperr.NewService("webhooks", apperr.KindNotFound, "webhooks.endpoint_not_found", "endpoint not found", err)
		}
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.lookup_endpoint_failed", "could not load endpoint", err)
	}
	if endpoint.Status != EndpointStatusActive {
		return nil, apperr.NewService("webhooks", apperr.KindForbidden, "webhooks.endpoint_disabled", "endpoint is disabled", nil)
	}

	e := &Event{
		ID:         uuid.New(),
		EndpointID: endpoint.ID,
		Method:     original.Method,
		Headers:    original.Headers,
		Body:       original.Body,
		SourceIP:   "replay",
		ReceivedAt: time.Now().UTC(),
	}
	if err := s.repo.CreateEvent(ctx, e); err != nil {
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.replay_failed", "could not replay event", err)
	}
	s.forwardAsync(endpoint.ID, e)
	s.broker.publish(endpoint.ID, *e)
	return e, nil
}

func (s *Service) CreateDestination(ctx context.Context, endpointID uuid.UUID, in CreateDestinationInput) (*Destination, error) {
	if _, err := s.GetEndpoint(ctx, endpointID); err != nil {
		return nil, err
	}
	d := &Destination{
		ID:         uuid.New(),
		EndpointID: endpointID,
		TargetURL:  strings.TrimSpace(in.TargetURL),
		Secret:     in.Secret,
		Status:     DestinationStatusActive,
	}
	if err := s.repo.CreateDestination(ctx, d); err != nil {
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.create_destination_failed", "could not create destination", err)
	}
	return d, nil
}

func (s *Service) ListDestinations(ctx context.Context, endpointID uuid.UUID) ([]Destination, error) {
	if _, err := s.GetEndpoint(ctx, endpointID); err != nil {
		return nil, err
	}
	destinations, err := s.repo.ListDestinationsByEndpoint(ctx, endpointID)
	if err != nil {
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.list_destinations_failed", "could not list destinations", err)
	}
	return destinations, nil
}

func (s *Service) ListDeliveries(ctx context.Context, eventID uuid.UUID) ([]DeliveryAttempt, error) {
	if _, err := s.GetEvent(ctx, eventID); err != nil {
		return nil, err
	}
	attempts, err := s.repo.ListDeliveryAttemptsByEvent(ctx, eventID)
	if err != nil {
		return nil, apperr.NewService("webhooks", apperr.KindInternal, "webhooks.list_deliveries_failed", "could not list delivery attempts", err)
	}
	return attempts, nil
}

// maxDeliveryAttempts bounds how many times forwarding retries a failed
// delivery before giving up.
const maxDeliveryAttempts = 3

// deliveryBackoff[i] is the delay before attempt i+1 (the first attempt is
// immediate).
var deliveryBackoff = []time.Duration{0, 2 * time.Second, 5 * time.Second}

// forwardAsync fans event out to every active destination on its endpoint,
// each in its own detached goroutine. It never blocks the caller, and a
// panic in one delivery can't affect the others or the request that
// triggered capture/replay.
func (s *Service) forwardAsync(endpointID uuid.UUID, event *Event) {
	ctx := context.Background()
	destinations, err := s.repo.ListDestinationsByEndpoint(ctx, endpointID)
	if err != nil {
		s.log.ErrorContext(ctx, "forward_list_destinations_failed", slog.Any("err", err))
		return
	}
	for _, d := range destinations {
		if d.Status != DestinationStatusActive {
			continue
		}
		dest := d
		go s.deliverWithRetries(ctx, event, &dest)
	}
}

func (s *Service) deliverWithRetries(ctx context.Context, event *Event, dest *Destination) {
	defer func() {
		if r := recover(); r != nil {
			s.log.ErrorContext(ctx, "forward_panic",
				slog.Any("panic", r),
				slog.String("destination_id", dest.ID.String()),
			)
		}
	}()

	for attempt := 1; attempt <= maxDeliveryAttempts; attempt++ {
		if delay := deliveryBackoff[attempt-1]; delay > 0 {
			time.Sleep(delay)
		}

		status, deliverErr := s.deliverOnce(ctx, event, dest)

		record := &DeliveryAttempt{
			ID:            uuid.New(),
			EventID:       event.ID,
			DestinationID: dest.ID,
			AttemptNumber: attempt,
			AttemptedAt:   time.Now().UTC(),
		}
		if status != 0 {
			respStatus := status
			record.ResponseStatus = &respStatus
		}

		success := deliverErr == nil && status >= 200 && status < 300
		if success {
			record.Status = DeliveryStatusSuccess
		} else {
			record.Status = DeliveryStatusFailed
			if deliverErr != nil {
				record.Error = deliverErr.Error()
			}
		}
		if err := s.repo.CreateDeliveryAttempt(ctx, record); err != nil {
			s.log.ErrorContext(ctx, "forward_record_attempt_failed", slog.Any("err", err))
		}
		if success {
			return
		}
	}
}

// deliverOnce POSTs event's original body to dest, signing it with
// dest.Secret the same way inbound captures are verified. Content-Type is
// taken from the event's own stored headers when present (falls back to
// application/json) — that's the one original header forwarded; others
// (Host, Content-Length, the original X-Webhook-Signature, etc.) are not,
// since they'd be meaningless or wrong on the new request.
func (s *Service) deliverOnce(ctx context.Context, event *Event, dest *Destination) (int, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, dest.TargetURL, strings.NewReader(event.Body))
	if err != nil {
		return 0, err
	}

	contentType := "application/json"
	var originalHeaders map[string][]string
	if json.Unmarshal(event.Headers, &originalHeaders) == nil {
		if ct, ok := originalHeaders["Content-Type"]; ok && len(ct) > 0 {
			contentType = ct[0]
		}
	}
	req.Header.Set("Content-Type", contentType)
	if dest.Secret != "" {
		req.Header.Set(SignatureHeader, computeSignature(dest.Secret, []byte(event.Body)))
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()
	return resp.StatusCode, nil
}

func isNotFound(err error) bool {
	var re *apperr.RepoError
	if errors.As(err, &re) {
		return re.Constraint == "not_found"
	}
	return false
}

func isUniqueViolation(err error) bool {
	return err != nil && strings.Contains(err.Error(), "SQLSTATE 23505")
}
