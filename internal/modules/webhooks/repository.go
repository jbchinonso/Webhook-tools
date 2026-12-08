// Package webhooks owns the webhook_endpoints, webhook_events,
// webhook_destinations, and delivery_attempts tables: registering capture
// endpoints, persisting whatever gets sent to them, and forwarding captured
// events on to each endpoint's destinations.
package webhooks

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"gorm.io/gorm"

	apperr "gateway/webhook/internal/commons/errors"
)

// Repository is the port. The service only sees this interface.
type Repository interface {
	CreateEndpoint(ctx context.Context, e *Endpoint) error
	ListEndpointsByOwner(ctx context.Context, ownerID uuid.UUID) ([]Endpoint, error)
	FindEndpointByID(ctx context.Context, id uuid.UUID) (*Endpoint, error)
	FindEndpointBySlug(ctx context.Context, slug string) (*Endpoint, error)

	CreateEvent(ctx context.Context, e *Event) error
	ListEventsByEndpoint(ctx context.Context, endpointID uuid.UUID) ([]Event, error)
	FindEventByID(ctx context.Context, id uuid.UUID) (*Event, error)

	CreateDestination(ctx context.Context, d *Destination) error
	ListDestinationsByEndpoint(ctx context.Context, endpointID uuid.UUID) ([]Destination, error)

	CreateDeliveryAttempt(ctx context.Context, a *DeliveryAttempt) error
	ListDeliveryAttemptsByEvent(ctx context.Context, eventID uuid.UUID) ([]DeliveryAttempt, error)
}

type repo struct {
	db *gorm.DB
}

// NewRepository takes the primary GORM handle.
func NewRepository(db *gorm.DB) Repository { return &repo{db: db} }

func (r *repo) CreateEndpoint(ctx context.Context, e *Endpoint) error {
	if err := r.db.WithContext(ctx).Create(e).Error; err != nil {
		return apperr.NewRepo("Insert", "webhook_endpoints", err)
	}
	return nil
}

func (r *repo) ListEndpointsByOwner(ctx context.Context, ownerID uuid.UUID) ([]Endpoint, error) {
	var endpoints []Endpoint
	err := r.db.WithContext(ctx).
		Where("owner_id = ?", ownerID).
		Order("created_at DESC").
		Find(&endpoints).Error
	if err != nil {
		return nil, apperr.NewRepo("Select", "webhook_endpoints", err)
	}
	return endpoints, nil
}

func (r *repo) FindEndpointByID(ctx context.Context, id uuid.UUID) (*Endpoint, error) {
	var e Endpoint
	err := r.db.WithContext(ctx).Where("id = ?", id).Take(&e).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.NewRepo("Select", "webhook_endpoints", err).WithConstraint("not_found")
		}
		return nil, apperr.NewRepo("Select", "webhook_endpoints", err)
	}
	return &e, nil
}

func (r *repo) FindEndpointBySlug(ctx context.Context, slug string) (*Endpoint, error) {
	var e Endpoint
	err := r.db.WithContext(ctx).Where("slug = ?", slug).Take(&e).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.NewRepo("Select", "webhook_endpoints", err).WithConstraint("not_found")
		}
		return nil, apperr.NewRepo("Select", "webhook_endpoints", err)
	}
	return &e, nil
}

func (r *repo) CreateEvent(ctx context.Context, e *Event) error {
	if err := r.db.WithContext(ctx).Create(e).Error; err != nil {
		return apperr.NewRepo("Insert", "webhook_events", err)
	}
	return nil
}

func (r *repo) ListEventsByEndpoint(ctx context.Context, endpointID uuid.UUID) ([]Event, error) {
	var events []Event
	err := r.db.WithContext(ctx).
		Where("endpoint_id = ?", endpointID).
		Order("received_at DESC").
		Find(&events).Error
	if err != nil {
		return nil, apperr.NewRepo("Select", "webhook_events", err)
	}
	return events, nil
}

func (r *repo) FindEventByID(ctx context.Context, id uuid.UUID) (*Event, error) {
	var e Event
	err := r.db.WithContext(ctx).Where("id = ?", id).Take(&e).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.NewRepo("Select", "webhook_events", err).WithConstraint("not_found")
		}
		return nil, apperr.NewRepo("Select", "webhook_events", err)
	}
	return &e, nil
}

func (r *repo) CreateDestination(ctx context.Context, d *Destination) error {
	if err := r.db.WithContext(ctx).Create(d).Error; err != nil {
		return apperr.NewRepo("Insert", "webhook_destinations", err)
	}
	return nil
}

func (r *repo) ListDestinationsByEndpoint(ctx context.Context, endpointID uuid.UUID) ([]Destination, error) {
	var destinations []Destination
	err := r.db.WithContext(ctx).
		Where("endpoint_id = ?", endpointID).
		Order("created_at DESC").
		Find(&destinations).Error
	if err != nil {
		return nil, apperr.NewRepo("Select", "webhook_destinations", err)
	}
	return destinations, nil
}

func (r *repo) CreateDeliveryAttempt(ctx context.Context, a *DeliveryAttempt) error {
	if err := r.db.WithContext(ctx).Create(a).Error; err != nil {
		return apperr.NewRepo("Insert", "delivery_attempts", err)
	}
	return nil
}

func (r *repo) ListDeliveryAttemptsByEvent(ctx context.Context, eventID uuid.UUID) ([]DeliveryAttempt, error) {
	var attempts []DeliveryAttempt
	err := r.db.WithContext(ctx).
		Where("event_id = ?", eventID).
		Order("attempted_at DESC").
		Find(&attempts).Error
	if err != nil {
		return nil, apperr.NewRepo("Select", "delivery_attempts", err)
	}
	return attempts, nil
}
