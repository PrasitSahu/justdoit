package users

import (
	"encoding/json"
	"net/http"

	root "github.com/PrasitSahu/justdoit"
	"github.com/PrasitSahu/justdoit/db"
	"github.com/PrasitSahu/justdoit/internal/api/v1/common"
)

type UpdateProfileRequest struct {
	FirstName string          `json:"first_name"`
	LastName  string          `json:"last_name"`
	Configs   json.RawMessage `json:"configs"`
}

type UserResponse struct {
	ID        string          `json:"id"`
	Email     string          `json:"email"`
	FirstName string          `json:"first_name"`
	LastName  string          `json:"last_name"`
	Configs   json.RawMessage `json:"configs"`
	CreatedAt string          `json:"created_at"`
}

func GetProfileHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	user, err := root.AppConfig.DB.GetUser(r.Context(), common.UUIDToPg(userID))
	if err != nil {
		common.WriteError(w, http.StatusNotFound, "User not found")
		return
	}

	var configs json.RawMessage = []byte("{}")
	if len(user.Configs) > 0 {
		configs = json.RawMessage(user.Configs)
	}

	common.WriteJSON(w, http.StatusOK, UserResponse{
		ID:        common.PgToUUID(user.ID).String(),
		Email:     user.Email,
		FirstName: common.PgTextToString(user.FirstName),
		LastName:  common.PgTextToString(user.LastName),
		Configs:   configs,
		CreatedAt: common.PgTimestamptzToTime(user.CreatedAt).Format(common.LayoutISO),
	})
}

func UpdateProfileHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	currentUser, err := root.AppConfig.DB.GetUser(r.Context(), common.UUIDToPg(userID))
	if err != nil {
		common.WriteError(w, http.StatusNotFound, "User not found")
		return
	}

	var req UpdateProfileRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	// Use existing values if empty in request
	firstName := req.FirstName
	if firstName == "" && req.FirstName == "" {
		firstName = common.PgTextToString(currentUser.FirstName)
	}
	lastName := req.LastName
	if lastName == "" && req.LastName == "" {
		lastName = common.PgTextToString(currentUser.LastName)
	}

	configsBytes := currentUser.Configs
	if req.Configs != nil {
		configsBytes = []byte(req.Configs)
	}

	params := db.UpdateUserParams{
		ID:        common.UUIDToPg(userID),
		FirstName: common.StringToPgText(firstName),
		LastName:  common.StringToPgText(lastName),
		Configs:   configsBytes,
	}

	updatedUser, err := root.AppConfig.DB.UpdateUser(r.Context(), params)
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to update profile")
		return
	}

	common.LogAudit(r.Context(), userID, "UPDATE_PROFILE", map[string]interface{}{
		"first_name": common.PgTextToString(currentUser.FirstName),
		"last_name":  common.PgTextToString(currentUser.LastName),
		"configs":    string(currentUser.Configs),
	}, map[string]interface{}{
		"first_name": firstName,
		"last_name":  lastName,
		"configs":    string(configsBytes),
	})

	var responseConfigs json.RawMessage = []byte("{}")
	if len(updatedUser.Configs) > 0 {
		responseConfigs = json.RawMessage(updatedUser.Configs)
	}

	common.WriteJSON(w, http.StatusOK, UserResponse{
		ID:        common.PgToUUID(updatedUser.ID).String(),
		Email:     updatedUser.Email,
		FirstName: common.PgTextToString(updatedUser.FirstName),
		LastName:  common.PgTextToString(updatedUser.LastName),
		Configs:   responseConfigs,
		CreatedAt: common.PgTimestamptzToTime(updatedUser.CreatedAt).Format(common.LayoutISO),
	})
}
