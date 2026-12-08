package users

import (
	"time"

	"github.com/google/uuid"
)

// User is an account that can own Endpoints (see internal/modules/webhooks).
type User struct {
	ID           uuid.UUID `gorm:"column:id;primaryKey;type:uuid"`
	Email        string    `gorm:"column:email"`
	PasswordHash string    `gorm:"column:password_hash"`
	CreatedAt    time.Time `gorm:"column:created_at"`
	UpdatedAt    time.Time `gorm:"column:updated_at"`
}

func (User) TableName() string { return "users" }
