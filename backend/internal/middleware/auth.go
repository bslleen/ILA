package middleware

import (
	"context"
	"net/http"
	"strings"

	"github.com/bslleen/ila-backend/internal/auth"
)

type contextKey string

const (
	keyUserID contextKey = "user_id"
	keyEmail  contextKey = "email"
	keyRole   contextKey = "role"
)

// Authenticate validates the Bearer JWT and injects claims into the request context.
func Authenticate(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		header := r.Header.Get("Authorization")
		if !strings.HasPrefix(header, "Bearer ") {
			writeUnauthorized(w, "missing or invalid authorization header")
			return
		}

		claims, err := auth.ValidateToken(strings.TrimPrefix(header, "Bearer "))
		if err != nil {
			writeUnauthorized(w, "invalid or expired token")
			return
		}

		ctx := context.WithValue(r.Context(), keyUserID, claims.UserID)
		ctx = context.WithValue(ctx, keyEmail, claims.Email)
		ctx = context.WithValue(ctx, keyRole, claims.Role)

		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// RequireOwner must be chained after Authenticate. It rejects non-owner tokens.
func RequireOwner(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if GetRole(r) != "owner" {
			w.Header().Set("Content-Type", "application/json")
			http.Error(w, `{"error":"owner access required"}`, http.StatusForbidden)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func GetUserID(r *http.Request) int64 {
	id, _ := r.Context().Value(keyUserID).(int64)
	return id
}

func GetRole(r *http.Request) string {
	role, _ := r.Context().Value(keyRole).(string)
	return role
}

func writeUnauthorized(w http.ResponseWriter, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusUnauthorized)
	w.Write([]byte(`{"error":"` + msg + `"}`)) //nolint:errcheck
}
