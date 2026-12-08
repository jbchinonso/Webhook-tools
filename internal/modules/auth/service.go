package auth

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"

	apperr "gateway/webhook/internal/commons/errors"
	"gateway/webhook/internal/commons/hashes"
	"gateway/webhook/internal/commons/jwt"
	"gateway/webhook/internal/modules/users"
)

type Service struct {
	repo   users.Repository
	issuer *jwt.Issuer
}

func NewService(repo users.Repository, issuer *jwt.Issuer) *Service {
	return &Service{repo: repo, issuer: issuer}
}

func (s *Service) Register(ctx context.Context, in RegisterInput) (*TokenResponse, error) {
	email := strings.ToLower(strings.TrimSpace(in.Email))

	if _, err := s.repo.FindByEmail(ctx, email); err == nil {
		return nil, apperr.NewService("auth", apperr.KindConflict, "auth.email_taken", "email already registered", nil)
	} else if !isNotFound(err) {
		return nil, apperr.NewService("auth", apperr.KindInternal, "auth.lookup_failed", "could not check email", err)
	}

	hash, err := hashes.HashPassword(in.Password)
	if err != nil {
		return nil, apperr.NewService("auth", apperr.KindInternal, "auth.hash_failed", "could not hash password", err)
	}

	u := &users.User{
		ID:           uuid.New(),
		Email:        email,
		PasswordHash: hash,
	}
	if err := s.repo.Create(ctx, u); err != nil {
		return nil, apperr.NewService("auth", apperr.KindInternal, "auth.register_failed", "could not register", err)
	}

	return s.issueFor(u)
}

func (s *Service) Login(ctx context.Context, in LoginInput) (*TokenResponse, error) {
	email := strings.ToLower(strings.TrimSpace(in.Email))

	u, err := s.repo.FindByEmail(ctx, email)
	if err != nil {
		if isNotFound(err) {
			return nil, apperr.NewService("auth", apperr.KindUnauthorized, "auth.invalid_credentials", "invalid credentials", nil)
		}
		return nil, apperr.NewService("auth", apperr.KindInternal, "auth.lookup_failed", "could not load user", err)
	}

	if err := hashes.ComparePassword(u.PasswordHash, in.Password); err != nil {
		return nil, apperr.NewService("auth", apperr.KindUnauthorized, "auth.invalid_credentials", "invalid credentials", nil)
	}

	return s.issueFor(u)
}

func (s *Service) Me(ctx context.Context, userID uuid.UUID) (*users.UserResponse, error) {
	u, err := s.repo.FindByID(ctx, userID)
	if err != nil {
		if isNotFound(err) {
			return nil, apperr.NewService("auth", apperr.KindNotFound, "auth.user_not_found", "user not found", err)
		}
		return nil, apperr.NewService("auth", apperr.KindInternal, "auth.lookup_failed", "could not load user", err)
	}
	resp := users.ToUserResponse(u)
	return &resp, nil
}

func (s *Service) issueFor(u *users.User) (*TokenResponse, error) {
	now := time.Now().UTC()
	token, exp, err := s.issuer.Issue(u.ID.String(), u.Email, now)
	if err != nil {
		return nil, apperr.NewService("auth", apperr.KindInternal, "auth.issue_token_failed", "could not issue token", err)
	}
	return &TokenResponse{
		AccessToken: token,
		TokenType:   "Bearer",
		ExpiresAt:   exp,
		User:        users.ToUserResponse(u),
	}, nil
}

func isNotFound(err error) bool {
	var re *apperr.RepoError
	if errors.As(err, &re) {
		return re.Constraint == "not_found"
	}
	return false
}
