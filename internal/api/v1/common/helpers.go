package common

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	root "github.com/PrasitSahu/justdoit"
	"github.com/PrasitSahu/justdoit/db"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

func GetJWTSecret() []byte {
	return []byte(root.AppConfig.Env.JWTSecret)
}

type contextKey string

const userIDKey contextKey = "user_id"

// Claims defines the JWT claims structure
type Claims struct {
	UserID string `json:"user_id"`
	jwt.RegisteredClaims
}

// GenerateJWT creates a new access token for a user
func GenerateJWT(userID uuid.UUID, duration time.Duration) (string, error) {
	claims := &Claims{
		UserID: userID.String(),
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(duration)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(GetJWTSecret())
}

// AuthMiddleware protects routes by validating the JWT token
func AuthMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		authHeader := r.Header.Get("Authorization")
		if authHeader == "" {
			WriteError(w, http.StatusUnauthorized, "Missing authorization header")
			return
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || strings.ToLower(parts[0]) != "bearer" {
			WriteError(w, http.StatusUnauthorized, "Invalid authorization header format")
			return
		}

		tokenString := parts[1]
		claims := &Claims{}

		token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
			return GetJWTSecret(), nil
		})

		if err != nil || !token.Valid {
			WriteError(w, http.StatusUnauthorized, "Invalid or expired token")
			return
		}

		userUUID, err := uuid.Parse(claims.UserID)
		if err != nil {
			WriteError(w, http.StatusUnauthorized, "Invalid user ID in token")
			return
		}

		ctx := context.WithValue(r.Context(), userIDKey, userUUID)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// GetUserID retrieves the authenticated user ID from context
func GetUserID(ctx context.Context) (uuid.UUID, error) {
	val := ctx.Value(userIDKey)
	if val == nil {
		return uuid.UUID{}, errors.New("unauthenticated")
	}
	userID, ok := val.(uuid.UUID)
	if !ok {
		return uuid.UUID{}, errors.New("invalid user ID type in context")
	}
	return userID, nil
}

// WriteJSON sends a JSON response
func WriteJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if data != nil {
		_ = json.NewEncoder(w).Encode(data)
	}
}

// WriteError sends a JSON error response
func WriteError(w http.ResponseWriter, status int, message string) {
	WriteJSON(w, status, map[string]string{"error": message})
}

// Helper conversions for pgtype
func UUIDToPg(u uuid.UUID) pgtype.UUID {
	return pgtype.UUID{Bytes: u, Valid: u != uuid.Nil}
}

func PgToUUID(p pgtype.UUID) uuid.UUID {
	if !p.Valid {
		return uuid.Nil
	}
	return p.Bytes
}

func StringToPgText(s string) pgtype.Text {
	return pgtype.Text{String: s, Valid: s != ""}
}

func PgTextToString(p pgtype.Text) string {
	if !p.Valid {
		return ""
	}
	return p.String
}

func TimeToPgTimestamptz(t time.Time) pgtype.Timestamptz {
	return pgtype.Timestamptz{Time: t, Valid: !t.IsZero()}
}

func PgTimestamptzToTime(p pgtype.Timestamptz) time.Time {
	if !p.Valid {
		return time.Time{}
	}
	return p.Time
}

const LayoutISO = "2006-01-02T15:04:05Z07:00"

// LogAudit saves an audit trail entry
func LogAudit(ctx context.Context, userID uuid.UUID, action string, from interface{}, to interface{}) {
	var fromJSON []byte
	var toJSON []byte
	var err error

	if from != nil {
		fromJSON, err = json.Marshal(from)
		if err != nil {
			log.Printf("failed to marshal from data for audit: %v", err)
		}
	}
	if to != nil {
		toJSON, err = json.Marshal(to)
		if err != nil {
			log.Printf("failed to marshal to data for audit: %v", err)
		}
	}

	params := db.CreateAuditTrailParams{
		ID:     UUIDToPg(uuid.New()),
		UserID: UUIDToPg(userID),
		Action: action,
		From:   fromJSON,
		To:     toJSON,
	}

	_, err = root.AppConfig.DB.CreateAuditTrail(ctx, params)
	if err != nil {
		log.Printf("failed to write audit log: %v", err)
	}
}
