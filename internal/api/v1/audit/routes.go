package audit

import (
	"encoding/json"
	"net/http"

	root "github.com/PrasitSahu/justdoit"
	"github.com/PrasitSahu/justdoit/internal/api/v1/common"
)

type AuditTrailResponse struct {
	ID        string          `json:"id"`
	UserID    string          `json:"user_id"`
	Action    string          `json:"action"`
	From      json.RawMessage `json:"from,omitempty"`
	To        json.RawMessage `json:"to,omitempty"`
	CreatedAt string          `json:"created_at"`
}

func ListAuditTrailsHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	trails, err := root.AppConfig.DB.ListAuditTrails(r.Context(), common.UUIDToPg(userID))
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to retrieve audit trails")
		return
	}

	response := make([]AuditTrailResponse, 0)
	for _, trail := range trails {
		var fromJSON json.RawMessage
		if len(trail.From) > 0 {
			fromJSON = json.RawMessage(trail.From)
		}

		var toJSON json.RawMessage
		if len(trail.To) > 0 {
			toJSON = json.RawMessage(trail.To)
		}

		response = append(response, AuditTrailResponse{
			ID:        common.PgToUUID(trail.ID).String(),
			UserID:    common.PgToUUID(trail.UserID).String(),
			Action:    trail.Action,
			From:      fromJSON,
			To:        toJSON,
			CreatedAt: common.PgTimestamptzToTime(trail.CreatedAt).Format(common.LayoutISO),
		})
	}

	common.WriteJSON(w, http.StatusOK, response)
}
