package tags

import (
	"encoding/json"
	"net/http"

	root "github.com/PrasitSahu/justdoit"
	"github.com/PrasitSahu/justdoit/db"
	"github.com/PrasitSahu/justdoit/internal/api/v1/common"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
)

type CreateTagRequest struct {
	Label string `json:"label"`
	Color int32  `json:"color"`
}

type UpdateTagRequest struct {
	Label string `json:"label"`
	Color int32  `json:"color"`
}

type TagResponse struct {
	ID        string `json:"id"`
	UserID    string `json:"user_id"`
	Label     string `json:"label"`
	Color     int32  `json:"color"`
	CreatedAt string `json:"created_at"`
}

func CreateTagHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	var req CreateTagRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.Label == "" {
		common.WriteError(w, http.StatusBadRequest, "Label is required")
		return
	}

	if len([]rune(req.Label)) > 30 {
		common.WriteError(w, http.StatusBadRequest, "Label must not exceed 30 characters")
		return
	}

	tags, err := root.AppConfig.DB.ListTags(r.Context(), common.UUIDToPg(userID))
	if err == nil && len(tags) >= 50 {
		common.WriteError(w, http.StatusBadRequest, "Maximum limit of 50 tags reached")
		return
	}

	tagID := uuid.New()
	params := db.CreateTagParams{
		ID:     common.UUIDToPg(tagID),
		UserID: common.UUIDToPg(userID),
		Label:  req.Label,
		Color:  req.Color,
	}

	tag, err := root.AppConfig.DB.CreateTag(r.Context(), params)
	if err != nil {
		common.WriteError(w, http.StatusConflict, "Tag with this label already exists")
		return
	}

	common.LogAudit(r.Context(), userID, "CREATE_TAG", nil, tag)

	common.WriteJSON(w, http.StatusCreated, TagResponse{
		ID:        common.PgToUUID(tag.ID).String(),
		UserID:    common.PgToUUID(tag.UserID).String(),
		Label:     tag.Label,
		Color:     tag.Color,
		CreatedAt: common.PgTimestamptzToTime(tag.CreatedAt).Format(common.LayoutISO),
	})
}

func GetTagHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	tagID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid tag ID format")
		return
	}

	tag, err := root.AppConfig.DB.GetTag(r.Context(), common.UUIDToPg(tagID))
	if err != nil {
		common.WriteError(w, http.StatusNotFound, "Tag not found")
		return
	}

	if common.PgToUUID(tag.UserID) != userID {
		common.WriteError(w, http.StatusNotFound, "Tag not found")
		return
	}

	common.WriteJSON(w, http.StatusOK, TagResponse{
		ID:        common.PgToUUID(tag.ID).String(),
		UserID:    common.PgToUUID(tag.UserID).String(),
		Label:     tag.Label,
		Color:     tag.Color,
		CreatedAt: common.PgTimestamptzToTime(tag.CreatedAt).Format(common.LayoutISO),
	})
}

func ListTagsHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	tags, err := root.AppConfig.DB.ListTags(r.Context(), common.UUIDToPg(userID))
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to retrieve tags")
		return
	}

	var response []TagResponse = make([]TagResponse, 0)
	for _, tag := range tags {
		response = append(response, TagResponse{
			ID:        common.PgToUUID(tag.ID).String(),
			UserID:    common.PgToUUID(tag.UserID).String(),
			Label:     tag.Label,
			Color:     tag.Color,
			CreatedAt: common.PgTimestamptzToTime(tag.CreatedAt).Format(common.LayoutISO),
		})
	}

	common.WriteJSON(w, http.StatusOK, response)
}

func UpdateTagHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	tagID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid tag ID format")
		return
	}

	tag, err := root.AppConfig.DB.GetTag(r.Context(), common.UUIDToPg(tagID))
	if err != nil {
		common.WriteError(w, http.StatusNotFound, "Tag not found")
		return
	}

	if common.PgToUUID(tag.UserID) != userID {
		common.WriteError(w, http.StatusNotFound, "Tag not found")
		return
	}

	var req UpdateTagRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.Label == "" {
		common.WriteError(w, http.StatusBadRequest, "Label is required")
		return
	}

	if len([]rune(req.Label)) > 30 {
		common.WriteError(w, http.StatusBadRequest, "Label must not exceed 30 characters")
		return
	}

	updatedTag, err := root.AppConfig.DB.UpdateTag(r.Context(), db.UpdateTagParams{
		ID:    tag.ID,
		Label: req.Label,
		Color: req.Color,
	})
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to update tag")
		return
	}

	common.LogAudit(r.Context(), userID, "UPDATE_TAG", tag, updatedTag)

	common.WriteJSON(w, http.StatusOK, TagResponse{
		ID:        common.PgToUUID(updatedTag.ID).String(),
		UserID:    common.PgToUUID(updatedTag.UserID).String(),
		Label:     updatedTag.Label,
		Color:     updatedTag.Color,
		CreatedAt: common.PgTimestamptzToTime(updatedTag.CreatedAt).Format(common.LayoutISO),
	})
}

func DeleteTagHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	tagID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid tag ID format")
		return
	}

	tag, err := root.AppConfig.DB.GetTag(r.Context(), common.UUIDToPg(tagID))
	if err != nil {
		common.WriteError(w, http.StatusNotFound, "Tag not found")
		return
	}

	if common.PgToUUID(tag.UserID) != userID {
		common.WriteError(w, http.StatusNotFound, "Tag not found")
		return
	}

	err = root.AppConfig.DB.DeleteTag(r.Context(), tag.ID)
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to delete tag")
		return
	}

	common.LogAudit(r.Context(), userID, "DELETE_TAG", tag, nil)

	common.WriteJSON(w, http.StatusOK, map[string]string{"message": "Tag deleted successfully"})
}
