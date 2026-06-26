package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"time"

	root "github.com/PrasitSahu/justdoit"
	"github.com/PrasitSahu/justdoit/db"
	"github.com/PrasitSahu/justdoit/internal/api/v1/common"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
	"golang.org/x/crypto/bcrypt"
)

type RegisterRequest struct {
	Email     string `json:"email"`
	Password  string `json:"password"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
}

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type RefreshRequest struct {
	RefreshToken string `json:"refresh_token"`
}

type AuthResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	ExpiresIn    int64  `json:"expires_in"` // in seconds
}

func hashToken(token string) string {
	h := sha256.New()
	h.Write([]byte(token))
	return hex.EncodeToString(h.Sum(nil))
}

func generateRandomToken() (string, error) {
	bytes := make([]byte, 32)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	return hex.EncodeToString(bytes), nil
}

// RegisterHandler registers a new user
func RegisterHandler(w http.ResponseWriter, r *http.Request) {
	var req RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.Email == "" || req.Password == "" {
		common.WriteError(w, http.StatusBadRequest, "Email and password are required")
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to hash password")
		return
	}

	userID := uuid.New()
	params := db.CreateUserParams{
		ID:        common.UUIDToPg(userID),
		Email:     req.Email,
		Password:  string(hashedPassword),
		FirstName: common.StringToPgText(req.FirstName),
		LastName:  common.StringToPgText(req.LastName),
		Configs:   []byte("{}"),
	}

	user, err := root.AppConfig.DB.CreateUser(r.Context(), params)
	if err != nil {
		log.Println(err)
		common.WriteError(w, http.StatusConflict, "Email already registered")
		return
	}

	SeedWelcomeData(r.Context(), userID)

	common.LogAudit(r.Context(), userID, "REGISTER_USER", nil, map[string]interface{}{
		"id":    userID.String(),
		"email": req.Email,
	})

	common.WriteJSON(w, http.StatusCreated, map[string]interface{}{
		"id":         common.PgToUUID(user.ID).String(),
		"email":      user.Email,
		"first_name": common.PgTextToString(user.FirstName),
		"last_name":  common.PgTextToString(user.LastName),
		"created_at": common.PgTimestamptzToTime(user.CreatedAt),
	})
}

// LoginHandler authenticates a user and returns JWT + refresh tokens
func LoginHandler(w http.ResponseWriter, r *http.Request) {
	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	user, err := root.AppConfig.DB.GetUserByEmail(r.Context(), req.Email)
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Invalid email or password")
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password)); err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Invalid email or password")
		return
	}

	userID := common.PgToUUID(user.ID)

	// Access Token (15 mins)
	accessToken, err := common.GenerateJWT(userID, 15*time.Minute)
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to generate access token")
		return
	}

	// Refresh Token (7 days)
	rawRefreshToken, err := generateRandomToken()
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to generate refresh token")
		return
	}
	tokenHash := hashToken(rawRefreshToken)

	_, err = root.AppConfig.DB.CreateRefreshToken(r.Context(), db.CreateRefreshTokenParams{
		ID:         common.UUIDToPg(uuid.New()),
		UserID:     user.ID,
		TokenHash:  tokenHash,
		ExpiresAt:  common.TimeToPgTimestamptz(time.Now().Add(7 * 24 * time.Hour)),
		ParentID:   pgtype.UUID{}, // Null
		ReplacedBy: pgtype.UUID{}, // Null
	})
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to store refresh token")
		return
	}

	common.LogAudit(r.Context(), userID, "LOGIN_USER", nil, nil)

	common.WriteJSON(w, http.StatusOK, AuthResponse{
		AccessToken:  accessToken,
		RefreshToken: rawRefreshToken,
		ExpiresIn:    900, // 15 mins in seconds
	})
}

// RefreshHandler rotates the refresh token and returns new tokens
func RefreshHandler(w http.ResponseWriter, r *http.Request) {
	var req RefreshRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	tokenHash := hashToken(req.RefreshToken)
	tokenRecord, err := root.AppConfig.DB.GetRefreshTokenByHash(r.Context(), tokenHash)
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Invalid refresh token")
		return
	}

	if tokenRecord.IsRevoked {
		common.WriteError(w, http.StatusUnauthorized, "Refresh token has been revoked")
		return
	}

	if time.Now().After(common.PgTimestamptzToTime(tokenRecord.ExpiresAt)) {
		common.WriteError(w, http.StatusUnauthorized, "Refresh token has expired")
		return
	}

	userID := common.PgToUUID(tokenRecord.UserID)

	// Invalidate the old token
	newRefreshTokenID := uuid.New()
	rawNewRefreshToken, err := generateRandomToken()
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to generate new refresh token")
		return
	}
	newHash := hashToken(rawNewRefreshToken)

	// Update replacement of the old token
	pgNewRefreshTokenID := common.UUIDToPg(newRefreshTokenID)
	err = root.AppConfig.DB.UpdateRefreshTokenReplacement(r.Context(), db.UpdateRefreshTokenReplacementParams{
		ID:         tokenRecord.ID,
		ReplacedBy: pgNewRefreshTokenID,
	})
	if err != nil {
		log.Println(err)
		common.WriteError(w, http.StatusInternalServerError, "Failed to update old refresh token")
		return
	}

	// Insert the new token
	_, err = root.AppConfig.DB.CreateRefreshToken(r.Context(), db.CreateRefreshTokenParams{
		ID:         pgNewRefreshTokenID,
		UserID:     tokenRecord.UserID,
		TokenHash:  newHash,
		ParentID:   tokenRecord.ID,
		ReplacedBy: pgtype.UUID{}, // Null
		ExpiresAt:  common.TimeToPgTimestamptz(time.Now().Add(7 * 24 * time.Hour)),
	})
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to create new refresh token")
		return
	}

	// Access Token
	accessToken, err := common.GenerateJWT(userID, 15*time.Minute)
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to generate access token")
		return
	}

	common.WriteJSON(w, http.StatusOK, AuthResponse{
		AccessToken:  accessToken,
		RefreshToken: rawNewRefreshToken,
		ExpiresIn:    900,
	})
}

// LogoutHandler revokes the given refresh token
func LogoutHandler(w http.ResponseWriter, r *http.Request) {
	var req RefreshRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	tokenHash := hashToken(req.RefreshToken)
	tokenRecord, err := root.AppConfig.DB.GetRefreshTokenByHash(r.Context(), tokenHash)
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Invalid refresh token")
		return
	}

	err = root.AppConfig.DB.RevokeRefreshToken(r.Context(), tokenRecord.ID)
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to revoke refresh token")
		return
	}

	common.LogAudit(r.Context(), common.PgToUUID(tokenRecord.UserID), "LOGOUT_USER", nil, nil)

	common.WriteJSON(w, http.StatusOK, map[string]string{"message": "Logged out successfully"})
}
