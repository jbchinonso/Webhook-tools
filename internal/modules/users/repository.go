// Package users owns the users table. It exposes a Repository used by the
// auth module for registration/login — no HTTP handlers of its own.
package users

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"gorm.io/gorm"

	apperr "gateway/webhook/internal/commons/errors"
)

// Repository is the port. The auth service only sees this interface.
type Repository interface {
	Create(ctx context.Context, u *User) error
	FindByEmail(ctx context.Context, email string) (*User, error)
	FindByID(ctx context.Context, id uuid.UUID) (*User, error)
}

type repo struct {
	db *gorm.DB
}

// NewRepository takes the primary GORM handle.
func NewRepository(db *gorm.DB) Repository { return &repo{db: db} }

func (r *repo) Create(ctx context.Context, u *User) error {
	if err := r.db.WithContext(ctx).Create(u).Error; err != nil {
		return apperr.NewRepo("Insert", "users", err)
	}
	return nil
}

func (r *repo) FindByEmail(ctx context.Context, email string) (*User, error) {
	var u User
	err := r.db.WithContext(ctx).Where("LOWER(email) = LOWER(?)", email).Take(&u).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.NewRepo("Select", "users", err).WithConstraint("not_found")
		}
		return nil, apperr.NewRepo("Select", "users", err)
	}
	return &u, nil
}

func (r *repo) FindByID(ctx context.Context, id uuid.UUID) (*User, error) {
	var u User
	err := r.db.WithContext(ctx).Where("id = ?", id).Take(&u).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.NewRepo("Select", "users", err).WithConstraint("not_found")
		}
		return nil, apperr.NewRepo("Select", "users", err)
	}
	return &u, nil
}
