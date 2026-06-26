package auth

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	root "github.com/PrasitSahu/justdoit"
	"github.com/PrasitSahu/justdoit/db"
	"github.com/PrasitSahu/justdoit/internal/api/v1/common"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"golang.org/x/crypto/bcrypt"
	"google.golang.org/api/idtoken"
)

type GoogleLoginRequest struct {
	IDToken string `json:"id_token"`
}

type GoogleTokenPayload struct {
	Sub           string
	Email         string
	EmailVerified bool
	FirstName     string
	LastName      string
}

// verifyGoogleToken is defined as a variable so that it can be mocked/stubbed in tests
var verifyGoogleToken = func(ctx context.Context, idToken string, audience string) (*GoogleTokenPayload, error) {
	payload, err := idtoken.Validate(ctx, idToken, audience)
	if err != nil {
		return nil, err
	}

	email, _ := payload.Claims["email"].(string)

	emailVerifiedVal, _ := payload.Claims["email_verified"]
	emailVerified := false
	if evBool, ok := emailVerifiedVal.(bool); ok {
		emailVerified = evBool
	} else if evStr, ok := emailVerifiedVal.(string); ok {
		emailVerified = evStr == "true"
	}

	sub, _ := payload.Claims["sub"].(string)
	givenName, _ := payload.Claims["given_name"].(string)
	familyName, _ := payload.Claims["family_name"].(string)

	return &GoogleTokenPayload{
		Sub:           sub,
		Email:         email,
		EmailVerified: emailVerified,
		FirstName:     givenName,
		LastName:      familyName,
	}, nil
}

func generateRandomPassword() (string, error) {
	bytes := make([]byte, 32)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	return hex.EncodeToString(bytes), nil
}

// GoogleLoginHandler handles login and registration using Google ID Token
func GoogleLoginHandler(w http.ResponseWriter, r *http.Request) {
	googleClientID := root.AppConfig.Env.GoogleClientID
	if googleClientID == "" {
		common.WriteError(w, http.StatusInternalServerError, "Google Client ID is not configured")
		return
	}

	var req GoogleLoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.IDToken == "" {
		common.WriteError(w, http.StatusBadRequest, "ID token is required")
		return
	}

	payload, err := verifyGoogleToken(r.Context(), req.IDToken, googleClientID)
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Invalid Google token: "+err.Error())
		return
	}

	if !payload.EmailVerified {
		common.WriteError(w, http.StatusUnauthorized, "Google email is not verified")
		return
	}

	var user db.User
	var isNewUser bool

	// 1. Try retrieving user by Google provider credentials
	user, err = root.AppConfig.DB.GetUserByAuth(r.Context(), db.GetUserByAuthParams{
		Provider:       "google",
		ProviderUserID: payload.Sub,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			// 2. Try retrieving user by Email
			user, err = root.AppConfig.DB.GetUserByEmail(r.Context(), payload.Email)
			if err != nil {
				if errors.Is(err, pgx.ErrNoRows) {
					// 3. Register a new user
					isNewUser = true

					randomPassword, err := generateRandomPassword()
					if err != nil {
						common.WriteError(w, http.StatusInternalServerError, "Failed to generate secure password")
						return
					}

					hashedPassword, err := bcrypt.GenerateFromPassword([]byte(randomPassword), bcrypt.DefaultCost)
					if err != nil {
						common.WriteError(w, http.StatusInternalServerError, "Failed to hash password")
						return
					}

					userID := uuid.New()
					params := db.CreateUserParams{
						ID:        common.UUIDToPg(userID),
						Email:     payload.Email,
						Password:  string(hashedPassword),
						FirstName: common.StringToPgText(payload.FirstName),
						LastName:  common.StringToPgText(payload.LastName),
						Configs:   []byte("{}"),
					}

					user, err = root.AppConfig.DB.CreateUser(r.Context(), params)
					if err != nil {
						common.WriteError(w, http.StatusInternalServerError, "Failed to register user")
						return
					}

					SeedWelcomeData(r.Context(), userID)

					// Link the newly created user to Google auth identity
					_, err = root.AppConfig.DB.CreateUserAuth(r.Context(), db.CreateUserAuthParams{
						ID:             common.UUIDToPg(uuid.New()),
						UserID:         user.ID,
						Provider:       "google",
						ProviderUserID: payload.Sub,
					})
					if err != nil {
						common.WriteError(w, http.StatusInternalServerError, "Failed to link auth provider")
						return
					}

					common.LogAudit(r.Context(), userID, "REGISTER_USER", nil, map[string]interface{}{
						"id":       userID.String(),
						"email":    payload.Email,
						"provider": "google",
					})
				} else {
					common.WriteError(w, http.StatusInternalServerError, "Database error")
					return
				}
			} else {
				// 4. Link Google Account to the existing email-based user
				_, err = root.AppConfig.DB.CreateUserAuth(r.Context(), db.CreateUserAuthParams{
					ID:             common.UUIDToPg(uuid.New()),
					UserID:         user.ID,
					Provider:       "google",
					ProviderUserID: payload.Sub,
				})
				if err != nil {
					// We might get an error if this user already has a Google login linked
					common.WriteError(w, http.StatusInternalServerError, "Failed to link Google account")
					return
				}
			}
		} else {
			common.WriteError(w, http.StatusInternalServerError, "Database error")
			return
		}
	}

	userIDUUID := common.PgToUUID(user.ID)

	// Access Token (15 mins)
	accessToken, err := common.GenerateJWT(userIDUUID, 15*time.Minute)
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

	action := "LOGIN_USER"
	if isNewUser {
		action = "REGISTER_USER"
	}
	common.LogAudit(r.Context(), userIDUUID, action, nil, map[string]interface{}{
		"provider": "google",
	})

	common.WriteJSON(w, http.StatusOK, AuthResponse{
		AccessToken:  accessToken,
		RefreshToken: rawRefreshToken,
		ExpiresIn:    900,
	})
}
