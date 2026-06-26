package todos

import (
	"encoding/json"
	"net/http"
	"time"

	root "github.com/PrasitSahu/justdoit"
	"github.com/PrasitSahu/justdoit/db"
	"github.com/PrasitSahu/justdoit/internal/api/v1/common"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

type CreateTodoRequest struct {
	TagID    string `json:"tag_id"`   // optional
	Text     string `json:"text"`     // required
	DueTime  string `json:"due_time"` // optional
	Priority string `json:"priority"` // optional
}

type UpdateTodoRequest struct {
	TagID       string `json:"tag_id"`
	Text        string `json:"text"`
	DueTime     string `json:"due_time"`
	Priority    string `json:"priority"`
	IsCompleted bool   `json:"is_completed"`
}

type TodoResponse struct {
	ID          string `json:"id"`
	UserID      string `json:"user_id"`
	TagID       string `json:"tag_id,omitempty"`
	Text        string `json:"text"`
	DueTime     string `json:"due_time,omitempty"`
	Priority    string `json:"priority,omitempty"`
	IsCompleted bool   `json:"is_completed"`
	CreatedAt   string `json:"created_at"`
}

func parsePriority(p string) db.NullPriorityLevel {
	if p == "" {
		return db.NullPriorityLevel{Valid: false}
	}
	level := db.PriorityLevel(p)
	switch level {
	case db.PriorityLevelLow, db.PriorityLevelMedium, db.PriorityLevelHigh:
		return db.NullPriorityLevel{PriorityLevel: level, Valid: true}
	default:
		return db.NullPriorityLevel{Valid: false}
	}
}

func parseDueTime(d string) pgtype.Timestamptz {
	if d == "" {
		return pgtype.Timestamptz{Valid: false}
	}
	t, err := time.Parse(time.RFC3339, d)
	if err != nil {
		return pgtype.Timestamptz{Valid: false}
	}
	return common.TimeToPgTimestamptz(t)
}

func formatTodoResponse(t db.Todo) TodoResponse {
	var tagIDStr string
	if t.TagID.Valid {
		tagIDStr = common.PgToUUID(t.TagID).String()
	}

	var dueTimeStr string
	if t.DueTime.Valid {
		dueTimeStr = common.PgTimestamptzToTime(t.DueTime).Format(common.LayoutISO)
	}

	var priorityStr string
	if t.Priority.Valid {
		priorityStr = string(t.Priority.PriorityLevel)
	}

	return TodoResponse{
		ID:          common.PgToUUID(t.ID).String(),
		UserID:      common.PgToUUID(t.UserID).String(),
		TagID:       tagIDStr,
		Text:        t.Text,
		DueTime:     dueTimeStr,
		Priority:    priorityStr,
		IsCompleted: t.IsCompleted,
		CreatedAt:   common.PgTimestamptzToTime(t.CreatedAt).Format(common.LayoutISO),
	}
}

func CreateTodoHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	var req CreateTodoRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.Text == "" {
		common.WriteError(w, http.StatusBadRequest, "Text is required")
		return
	}

	if len([]rune(req.Text)) > 255 {
		common.WriteError(w, http.StatusBadRequest, "Text must not exceed 255 characters")
		return
	}

	todos, err := root.AppConfig.DB.ListTodos(r.Context(), common.UUIDToPg(userID))
	if err == nil && len(todos) >= 200 {
		common.WriteError(w, http.StatusBadRequest, "Maximum limit of 200 tasks reached")
		return
	}

	var pgTagID pgtype.UUID
	if req.TagID != "" {
		parsedTagID, err := uuid.Parse(req.TagID)
		if err != nil {
			common.WriteError(w, http.StatusBadRequest, "Invalid tag ID format")
			return
		}
		// Validate tag exists and belongs to user
		tag, err := root.AppConfig.DB.GetTag(r.Context(), common.UUIDToPg(parsedTagID))
		if err != nil || common.PgToUUID(tag.UserID) != userID {
			common.WriteError(w, http.StatusBadRequest, "Tag not found")
			return
		}
		pgTagID = common.UUIDToPg(parsedTagID)
	}

	todoID := uuid.New()
	params := db.CreateTodoParams{
		ID:       common.UUIDToPg(todoID),
		UserID:   common.UUIDToPg(userID),
		TagID:    pgTagID,
		Text:     req.Text,
		DueTime:  parseDueTime(req.DueTime),
		Priority: parsePriority(req.Priority),
	}

	todo, err := root.AppConfig.DB.CreateTodo(r.Context(), params)
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to create todo")
		return
	}

	common.LogAudit(r.Context(), userID, "CREATE_TODO", nil, todo)

	common.WriteJSON(w, http.StatusCreated, formatTodoResponse(todo))
}

func GetTodoHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	todoID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid todo ID format")
		return
	}

	todo, err := root.AppConfig.DB.GetTodo(r.Context(), common.UUIDToPg(todoID))
	if err != nil {
		common.WriteError(w, http.StatusNotFound, "Todo not found")
		return
	}

	if common.PgToUUID(todo.UserID) != userID {
		common.WriteError(w, http.StatusNotFound, "Todo not found")
		return
	}

	common.WriteJSON(w, http.StatusOK, formatTodoResponse(todo))
}

func ListTodosHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	todos, err := root.AppConfig.DB.ListTodos(r.Context(), common.UUIDToPg(userID))
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to retrieve todos")
		return
	}

	response := make([]TodoResponse, 0)
	for _, todo := range todos {
		response = append(response, formatTodoResponse(todo))
	}

	common.WriteJSON(w, http.StatusOK, response)
}

func UpdateTodoHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	todoID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid todo ID format")
		return
	}

	todo, err := root.AppConfig.DB.GetTodo(r.Context(), common.UUIDToPg(todoID))
	if err != nil {
		common.WriteError(w, http.StatusNotFound, "Todo not found")
		return
	}

	if common.PgToUUID(todo.UserID) != userID {
		common.WriteError(w, http.StatusNotFound, "Todo not found")
		return
	}

	var req UpdateTodoRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.Text == "" {
		common.WriteError(w, http.StatusBadRequest, "Text is required")
		return
	}

	if len([]rune(req.Text)) > 255 {
		common.WriteError(w, http.StatusBadRequest, "Text must not exceed 255 characters")
		return
	}

	var pgTagID pgtype.UUID
	if req.TagID != "" {
		parsedTagID, err := uuid.Parse(req.TagID)
		if err != nil {
			common.WriteError(w, http.StatusBadRequest, "Invalid tag ID format")
			return
		}
		// Validate tag exists and belongs to user
		tag, err := root.AppConfig.DB.GetTag(r.Context(), common.UUIDToPg(parsedTagID))
		if err != nil || common.PgToUUID(tag.UserID) != userID {
			common.WriteError(w, http.StatusBadRequest, "Tag not found")
			return
		}
		pgTagID = common.UUIDToPg(parsedTagID)
	}

	updatedTodo, err := root.AppConfig.DB.UpdateTodo(r.Context(), db.UpdateTodoParams{
		ID:          todo.ID,
		TagID:       pgTagID,
		Text:        req.Text,
		DueTime:     parseDueTime(req.DueTime),
		Priority:    parsePriority(req.Priority),
		IsCompleted: req.IsCompleted,
	})
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to update todo")
		return
	}

	common.LogAudit(r.Context(), userID, "UPDATE_TODO", todo, updatedTodo)

	common.WriteJSON(w, http.StatusOK, formatTodoResponse(updatedTodo))
}

func DeleteTodoHandler(w http.ResponseWriter, r *http.Request) {
	userID, err := common.GetUserID(r.Context())
	if err != nil {
		common.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	todoID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		common.WriteError(w, http.StatusBadRequest, "Invalid todo ID format")
		return
	}

	todo, err := root.AppConfig.DB.GetTodo(r.Context(), common.UUIDToPg(todoID))
	if err != nil {
		common.WriteError(w, http.StatusNotFound, "Todo not found")
		return
	}

	if common.PgToUUID(todo.UserID) != userID {
		common.WriteError(w, http.StatusNotFound, "Todo not found")
		return
	}

	err = root.AppConfig.DB.DeleteTodo(r.Context(), todo.ID)
	if err != nil {
		common.WriteError(w, http.StatusInternalServerError, "Failed to delete todo")
		return
	}

	common.LogAudit(r.Context(), userID, "DELETE_TODO", todo, nil)

	common.WriteJSON(w, http.StatusOK, map[string]string{"message": "Todo deleted successfully"})
}
