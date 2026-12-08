package webhooks

import (
	"time"

	"github.com/google/uuid"
)

// Endpoint is a capture point that a third-party system sends webhooks to,
// reached at a stable public path keyed by Slug (see init.go).
type Endpoint struct {
	ID        uuid.UUID  `gorm:"column:id;primaryKey;type:uuid"`
	Name      string     `gorm:"column:name"`
	Slug      string     `gorm:"column:slug"`
	Secret    string     `gorm:"column:secret"`
	Status    string     `gorm:"column:status"`
	OwnerID   *uuid.UUID `gorm:"column:owner_id;type:uuid"`
	CreatedAt time.Time  `gorm:"column:created_at"`
	UpdatedAt time.Time  `gorm:"column:updated_at"`
}

func (Endpoint) TableName() string { return "webhook_endpoints" }

const (
	EndpointStatusActive   = "active"
	EndpointStatusDisabled = "disabled"
)

// Event is one captured inbound delivery for an Endpoint.
type Event struct {
	ID         uuid.UUID `gorm:"column:id;primaryKey;type:uuid"`
	EndpointID uuid.UUID `gorm:"column:endpoint_id;type:uuid;index"`
	Method     string    `gorm:"column:method"`
	Headers    []byte    `gorm:"column:headers;type:jsonb"`
	Body       string    `gorm:"column:body"`
	SourceIP   string    `gorm:"column:source_ip"`
	ReceivedAt time.Time `gorm:"column:received_at;index"`
}

func (Event) TableName() string { return "webhook_events" }

// Destination is a forwarding target on an Endpoint: every active Destination
// receives a copy of every Event captured by its Endpoint (see
// Service.forwardAsync).
type Destination struct {
	ID         uuid.UUID `gorm:"column:id;primaryKey;type:uuid"`
	EndpointID uuid.UUID `gorm:"column:endpoint_id;type:uuid;index"`
	TargetURL  string    `gorm:"column:target_url"`
	Secret     string    `gorm:"column:secret"`
	Status     string    `gorm:"column:status"`
	CreatedAt  time.Time `gorm:"column:created_at"`
	UpdatedAt  time.Time `gorm:"column:updated_at"`
}

func (Destination) TableName() string { return "webhook_destinations" }

const (
	DestinationStatusActive   = "active"
	DestinationStatusDisabled = "disabled"
)

// DeliveryAttempt is one forward attempt of an Event to a Destination.
type DeliveryAttempt struct {
	ID             uuid.UUID `gorm:"column:id;primaryKey;type:uuid"`
	EventID        uuid.UUID `gorm:"column:event_id;type:uuid;index"`
	DestinationID  uuid.UUID `gorm:"column:destination_id;type:uuid"`
	AttemptNumber  int       `gorm:"column:attempt_number"`
	Status         string    `gorm:"column:status"`
	ResponseStatus *int      `gorm:"column:response_status"`
	Error          string    `gorm:"column:error"`
	AttemptedAt    time.Time `gorm:"column:attempted_at"`
}

func (DeliveryAttempt) TableName() string { return "delivery_attempts" }

const (
	DeliveryStatusSuccess = "success"
	DeliveryStatusFailed  = "failed"
)
