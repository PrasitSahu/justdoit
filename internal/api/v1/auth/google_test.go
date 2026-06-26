package auth

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	root "github.com/PrasitSahu/justdoit"
	"github.com/PrasitSahu/justdoit/db"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
)

// Mock implementation of pgx.Row
type mockRow struct {
	scanFunc func(dest ...any) error
}

func (m mockRow) Scan(dest ...any) error {
	if m.scanFunc != nil {
		return m.scanFunc(dest...)
	}
	return nil
}

// Mock implementation of db.DBTX
type mockDBTX struct {
	queryRowFunc func(ctx context.Context, sql string, args ...any) pgx.Row
	execFunc     func(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	queryFunc    func(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}

func (m *mockDBTX) QueryRow(ctx context.Context, sql string, args ...any) pgx.Row {
	if m.queryRowFunc != nil {
		return m.queryRowFunc(ctx, sql, args...)
	}
	return mockRow{}
}

func (m *mockDBTX) Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error) {
	if m.execFunc != nil {
		return m.execFunc(ctx, sql, args...)
	}
	return pgconn.CommandTag{}, nil
}

func (m *mockDBTX) Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error) {
	if m.queryFunc != nil {
		return m.queryFunc(ctx, sql, args...)
	}
	return nil, nil
}

func mockUserRow(user db.User, err error) pgx.Row {
	return mockRow{
		scanFunc: func(dest ...any) error {
			if err != nil {
				return err
			}
			*(dest[0].(*pgtype.UUID)) = user.ID
			*(dest[1].(*string)) = user.Email
			*(dest[2].(*string)) = user.Password
			*(dest[3].(*pgtype.Text)) = user.FirstName
			*(dest[4].(*pgtype.Text)) = user.LastName
			*(dest[5].(*[]byte)) = user.Configs
			*(dest[6].(*pgtype.Timestamptz)) = user.CreatedAt
			return nil
		},
	}
}

func mockUserAuthRow(ua db.UserAuthentication, err error) pgx.Row {
	return mockRow{
		scanFunc: func(dest ...any) error {
			if err != nil {
				return err
			}
			*(dest[0].(*pgtype.UUID)) = ua.ID
			*(dest[1].(*pgtype.UUID)) = ua.UserID
			*(dest[2].(*string)) = ua.Provider
			*(dest[3].(*string)) = ua.ProviderUserID
			*(dest[4].(*pgtype.Timestamptz)) = ua.CreatedAt
			return nil
		},
	}
}

func mockRefreshTokenRow(rt db.RefreshToken, err error) pgx.Row {
	return mockRow{
		scanFunc: func(dest ...any) error {
			if err != nil {
				return err
			}
			*(dest[0].(*pgtype.UUID)) = rt.ID
			*(dest[1].(*pgtype.UUID)) = rt.UserID
			*(dest[2].(*string)) = rt.TokenHash
			*(dest[3].(*pgtype.UUID)) = rt.ParentID
			*(dest[4].(*pgtype.UUID)) = rt.ReplacedBy
			*(dest[5].(*bool)) = rt.IsRevoked
			*(dest[6].(*pgtype.Timestamptz)) = rt.CreatedAt
			*(dest[7].(*pgtype.Timestamptz)) = rt.ExpiresAt
			return nil
		},
	}
}

func mockAuditTrailRow(at db.AuditTrail, err error) pgx.Row {
	return mockRow{
		scanFunc: func(dest ...any) error {
			if err != nil {
				return err
			}
			*(dest[0].(*pgtype.UUID)) = at.ID
			*(dest[1].(*pgtype.UUID)) = at.UserID
			*(dest[2].(*string)) = at.Action
			*(dest[3].(*[]byte)) = at.From
			*(dest[4].(*[]byte)) = at.To
			*(dest[5].(*pgtype.Timestamptz)) = at.CreatedAt
			return nil
		},
	}
}

func TestGoogleLoginHandler(t *testing.T) {
	// Backup and defer restore of global config and verify function
	originalConfig := root.AppConfig
	originalVerify := verifyGoogleToken
	defer func() {
		root.AppConfig = originalConfig
		verifyGoogleToken = originalVerify
	}()

	// Helper to create a test HTTP request
	createRequest := func(body any) *http.Request {
		jsonBytes, _ := json.Marshal(body)
		req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/google", bytes.NewBuffer(jsonBytes))
		req.Header.Set("Content-Type", "application/json")
		return req
	}

	t.Run("Google Client ID not configured", func(t *testing.T) {
		root.AppConfig.Env.GoogleClientID = ""

		w := httptest.NewRecorder()
		r := createRequest(GoogleLoginRequest{IDToken: "dummy"})

		GoogleLoginHandler(w, r)

		if w.Code != http.StatusInternalServerError {
			t.Errorf("expected status %d, got %d", http.StatusInternalServerError, w.Code)
		}
		if !strings.Contains(w.Body.String(), "Google Client ID is not configured") {
			t.Errorf("expected config error message, got %s", w.Body.String())
		}
	})

	t.Run("Missing ID token", func(t *testing.T) {
		root.AppConfig.Env.GoogleClientID = "client-id-xyz"

		w := httptest.NewRecorder()
		r := createRequest(GoogleLoginRequest{IDToken: ""})

		GoogleLoginHandler(w, r)

		if w.Code != http.StatusBadRequest {
			t.Errorf("expected status %d, got %d", http.StatusBadRequest, w.Code)
		}
		if !strings.Contains(w.Body.String(), "ID token is required") {
			t.Errorf("expected validation error message, got %s", w.Body.String())
		}
	})

	t.Run("Invalid Google token", func(t *testing.T) {
		root.AppConfig.Env.GoogleClientID = "client-id-xyz"
		verifyGoogleToken = func(ctx context.Context, idToken string, audience string) (*GoogleTokenPayload, error) {
			return nil, errors.New("invalid signature")
		}

		w := httptest.NewRecorder()
		r := createRequest(GoogleLoginRequest{IDToken: "invalid-token"})

		GoogleLoginHandler(w, r)

		if w.Code != http.StatusUnauthorized {
			t.Errorf("expected status %d, got %d", http.StatusUnauthorized, w.Code)
		}
		if !strings.Contains(w.Body.String(), "Invalid Google token: invalid signature") {
			t.Errorf("expected signature error message, got %s", w.Body.String())
		}
	})

	t.Run("Google email not verified", func(t *testing.T) {
		root.AppConfig.Env.GoogleClientID = "client-id-xyz"
		verifyGoogleToken = func(ctx context.Context, idToken string, audience string) (*GoogleTokenPayload, error) {
			return &GoogleTokenPayload{
				Sub:           "google-id-1",
				Email:         "user@example.com",
				EmailVerified: false,
				FirstName:     "John",
				LastName:      "Doe",
			}, nil
		}

		w := httptest.NewRecorder()
		r := createRequest(GoogleLoginRequest{IDToken: "unverified-email-token"})

		GoogleLoginHandler(w, r)

		if w.Code != http.StatusUnauthorized {
			t.Errorf("expected status %d, got %d", http.StatusUnauthorized, w.Code)
		}
		if !strings.Contains(w.Body.String(), "Google email is not verified") {
			t.Errorf("expected verification error message, got %s", w.Body.String())
		}
	})

	t.Run("Successful Login (Existing User by Google ID)", func(t *testing.T) {
		root.AppConfig.Env.GoogleClientID = "client-id-xyz"
		root.AppConfig.Env.JWTSecret = "test-secret"
		
		userID := uuid.New()
		userEmail := "existing@example.com"
		existingUser := db.User{
			ID:        pgtype.UUID{Bytes: userID, Valid: true},
			Email:     userEmail,
			Password:  "hashed-password",
			FirstName: pgtype.Text{String: "John", Valid: true},
			LastName:  pgtype.Text{String: "Doe", Valid: true},
			Configs:   []byte("{}"),
			CreatedAt: pgtype.Timestamptz{Time: time.Now(), Valid: true},
		}

		verifyGoogleToken = func(ctx context.Context, idToken string, audience string) (*GoogleTokenPayload, error) {
			return &GoogleTokenPayload{
				Sub:           "google-sub-123",
				Email:         userEmail,
				EmailVerified: true,
				FirstName:     "John",
				LastName:      "Doe",
			}, nil
		}

		mockDB := &mockDBTX{
			queryRowFunc: func(ctx context.Context, sql string, args ...any) pgx.Row {
				if strings.Contains(sql, "GetUserByAuth") {
					return mockUserRow(existingUser, nil)
				}
				if strings.Contains(sql, "CreateRefreshToken") {
					return mockRefreshTokenRow(db.RefreshToken{
						ID:        args[0].(pgtype.UUID),
						UserID:    args[1].(pgtype.UUID),
						TokenHash: args[2].(string),
						ExpiresAt: args[5].(pgtype.Timestamptz),
					}, nil)
				}
				if strings.Contains(sql, "CreateAuditTrail") {
					return mockAuditTrailRow(db.AuditTrail{}, nil)
				}
				return mockRow{}
			},
		}
		root.AppConfig.DB = db.New(mockDB)

		w := httptest.NewRecorder()
		r := createRequest(GoogleLoginRequest{IDToken: "valid-google-token"})

		GoogleLoginHandler(w, r)

		if w.Code != http.StatusOK {
			t.Fatalf("expected status %d, got %d. Body: %s", http.StatusOK, w.Code, w.Body.String())
		}

		var resp AuthResponse
		if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
			t.Fatalf("failed to decode response: %v", err)
		}

		if resp.AccessToken == "" {
			t.Error("access token is empty")
		}
		if resp.RefreshToken == "" {
			t.Error("refresh token is empty")
		}
	})

	t.Run("Successful Login (Link Existing Email Account)", func(t *testing.T) {
		root.AppConfig.Env.GoogleClientID = "client-id-xyz"
		root.AppConfig.Env.JWTSecret = "test-secret"
		
		userID := uuid.New()
		userEmail := "existing-email@example.com"
		existingUserWithoutGoogle := db.User{
			ID:        pgtype.UUID{Bytes: userID, Valid: true},
			Email:     userEmail,
			Password:  "hashed-password",
			FirstName: pgtype.Text{String: "John", Valid: true},
			LastName:  pgtype.Text{String: "Doe", Valid: true},
			Configs:   []byte("{}"),
			CreatedAt: pgtype.Timestamptz{Time: time.Now(), Valid: true},
		}

		verifyGoogleToken = func(ctx context.Context, idToken string, audience string) (*GoogleTokenPayload, error) {
			return &GoogleTokenPayload{
				Sub:           "google-sub-789",
				Email:         userEmail,
				EmailVerified: true,
				FirstName:     "John",
				LastName:      "Doe",
			}, nil
		}

		var linkCalled bool
		mockDB := &mockDBTX{
			queryRowFunc: func(ctx context.Context, sql string, args ...any) pgx.Row {
				if strings.Contains(sql, "GetUserByAuth") {
					return mockUserRow(db.User{}, pgx.ErrNoRows)
				}
				if strings.Contains(sql, "GetUserByEmail") {
					return mockUserRow(existingUserWithoutGoogle, nil)
				}
				if strings.Contains(sql, "CreateUserAuth") {
					linkCalled = true
					return mockUserAuthRow(db.UserAuthentication{
						ID:             args[0].(pgtype.UUID),
						UserID:         args[1].(pgtype.UUID),
						Provider:       args[2].(string),
						ProviderUserID: args[3].(string),
					}, nil)
				}
				if strings.Contains(sql, "CreateRefreshToken") {
					return mockRefreshTokenRow(db.RefreshToken{
						ID:        args[0].(pgtype.UUID),
						UserID:    args[1].(pgtype.UUID),
						TokenHash: args[2].(string),
						ExpiresAt: args[5].(pgtype.Timestamptz),
					}, nil)
				}
				if strings.Contains(sql, "CreateAuditTrail") {
					return mockAuditTrailRow(db.AuditTrail{}, nil)
				}
				return mockRow{}
			},
		}
		root.AppConfig.DB = db.New(mockDB)

		w := httptest.NewRecorder()
		r := createRequest(GoogleLoginRequest{IDToken: "link-google-token"})

		GoogleLoginHandler(w, r)

		if w.Code != http.StatusOK {
			t.Fatalf("expected status %d, got %d. Body: %s", http.StatusOK, w.Code, w.Body.String())
		}
		if !linkCalled {
			t.Error("expected CreateUserAuth to be called to link provider")
		}

		var resp AuthResponse
		if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
			t.Fatalf("failed to decode response: %v", err)
		}
		if resp.AccessToken == "" {
			t.Error("access token is empty")
		}
	})

	t.Run("Successful Register (New User)", func(t *testing.T) {
		root.AppConfig.Env.GoogleClientID = "client-id-xyz"
		root.AppConfig.Env.JWTSecret = "test-secret"
		
		userEmail := "newuser@example.com"
		verifyGoogleToken = func(ctx context.Context, idToken string, audience string) (*GoogleTokenPayload, error) {
			return &GoogleTokenPayload{
				Sub:           "google-sub-456",
				Email:         userEmail,
				EmailVerified: true,
				FirstName:     "Jane",
				LastName:      "Doe",
			}, nil
		}

		var createdUser db.User
		var createUserCalled bool
		var linkCalled bool

		mockDB := &mockDBTX{
			queryRowFunc: func(ctx context.Context, sql string, args ...any) pgx.Row {
				if strings.Contains(sql, "GetUserByAuth") {
					return mockUserRow(db.User{}, pgx.ErrNoRows)
				}
				if strings.Contains(sql, "GetUserByEmail") {
					return mockUserRow(db.User{}, pgx.ErrNoRows)
				}
				if strings.Contains(sql, "CreateUserAuth") {
					linkCalled = true
					return mockUserAuthRow(db.UserAuthentication{
						ID:             args[0].(pgtype.UUID),
						UserID:         args[1].(pgtype.UUID),
						Provider:       args[2].(string),
						ProviderUserID: args[3].(string),
					}, nil)
				}
				if strings.Contains(sql, "CreateUser") {
					createUserCalled = true
					createdUser = db.User{
						ID:        args[0].(pgtype.UUID),
						Email:     args[1].(string),
						Password:  args[2].(string),
						FirstName: args[3].(pgtype.Text),
						LastName:  args[4].(pgtype.Text),
						Configs:   args[5].([]byte),
						CreatedAt: pgtype.Timestamptz{Time: time.Now(), Valid: true},
					}
					return mockUserRow(createdUser, nil)
				}
				if strings.Contains(sql, "CreateRefreshToken") {
					return mockRefreshTokenRow(db.RefreshToken{
						ID:        args[0].(pgtype.UUID),
						UserID:    args[1].(pgtype.UUID),
						TokenHash: args[2].(string),
						ExpiresAt: args[5].(pgtype.Timestamptz),
					}, nil)
				}
				if strings.Contains(sql, "CreateAuditTrail") {
					return mockAuditTrailRow(db.AuditTrail{}, nil)
				}
				if strings.Contains(sql, "CreateTag") {
					return mockRow{
						scanFunc: func(dest ...any) error {
							*(dest[0].(*pgtype.UUID)) = args[0].(pgtype.UUID)
							*(dest[1].(*pgtype.UUID)) = args[1].(pgtype.UUID)
							*(dest[2].(*string)) = args[2].(string)
							*(dest[3].(*int32)) = args[3].(int32)
							*(dest[4].(*pgtype.Timestamptz)) = pgtype.Timestamptz{Time: time.Now(), Valid: true}
							return nil
						},
					}
				}
				if strings.Contains(sql, "CreateTodo") {
					return mockRow{
						scanFunc: func(dest ...any) error {
							*(dest[0].(*pgtype.UUID)) = args[0].(pgtype.UUID)
							*(dest[1].(*pgtype.UUID)) = args[1].(pgtype.UUID)
							*(dest[2].(*pgtype.UUID)) = args[2].(pgtype.UUID)
							*(dest[3].(*string)) = args[3].(string)
							*(dest[4].(*pgtype.Timestamptz)) = args[4].(pgtype.Timestamptz)
							*(dest[5].(*db.NullPriorityLevel)) = args[5].(db.NullPriorityLevel)
							*(dest[6].(*bool)) = false
							*(dest[7].(*pgtype.Timestamptz)) = pgtype.Timestamptz{Time: time.Now(), Valid: true}
							return nil
						},
					}
				}
				return mockRow{}
			},
		}
		root.AppConfig.DB = db.New(mockDB)

		w := httptest.NewRecorder()
		r := createRequest(GoogleLoginRequest{IDToken: "new-google-token"})

		GoogleLoginHandler(w, r)

		if w.Code != http.StatusOK {
			t.Fatalf("expected status %d, got %d. Body: %s", http.StatusOK, w.Code, w.Body.String())
		}

		if !createUserCalled {
			t.Error("expected CreateUser to be called for a new user")
		}
		if !linkCalled {
			t.Error("expected CreateUserAuth to be called to link new user to Google provider")
		}

		if createdUser.Email != userEmail {
			t.Errorf("expected created user email %s, got %s", userEmail, createdUser.Email)
		}

		var resp AuthResponse
		if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
			t.Fatalf("failed to decode response: %v", err)
		}

		if resp.AccessToken == "" {
			t.Error("access token is empty")
		}
		if resp.RefreshToken == "" {
			t.Error("refresh token is empty")
		}
	})
}
